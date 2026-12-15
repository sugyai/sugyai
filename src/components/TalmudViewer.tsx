'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  SefariaCommentary,
  SefariaTextResponse,
  classifyCommentary,
  deTransliterate,
  fetchDafYomiRef,
  getCommentaryTitle,
  getHebrewBooksUrl,
  getTalmudText,
  isDirectPageCommentary,
  isValidRef,
  prefetchTalmudText,
  stripHtml,
} from '@/lib/sefaria';
import { getAdjacentRef, normalizeRef } from '@/lib/tractates';
import { fetchSugyaFlowchart, streamAiAction } from '@/lib/aiStream';
import {
  AiStudyMode,
  ChatTurn,
  FocusedPanel,
  MobileTab,
  SelectedCommentaryPayload,
  StudyBookmark,
  SugyaFlowchartData,
  SurroundingContextPayload,
  TextZoom,
  ThemeMode,
} from './types';
import { StudyHeader } from './StudyHeader';
import { ReferenceModal } from './ReferenceModal';
import { AiAssistantPanel } from './AiAssistantPanel';
import { CommentaryPane } from './CommentaryPane';
import { CommentaryModal } from './CommentaryModal';
import { VilnaModal } from './VilnaModal';
import { SourcesModal } from './SourcesModal';

interface TalmudViewerProps {
  initialRef?: string;
}

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const STORAGE_KEYS = {
  ref: 'sugyai_current_ref',
  theme: 'sugyai_theme',
  zoom: 'sugyai_zoom',
  bookmarks: 'sugyai_bookmarks',
  history: 'sugyai_history',
  aiCache: 'sugyai_ai_translations',
  aiExplainCache: 'sugyai_ai_explanations',
} as const;

export default function TalmudViewer({ initialRef = 'Berakhot 2a' }: TalmudViewerProps) {
  const isClient = useIsClient();

  const [currentRef, setCurrentRef] = useState(initialRef);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [data, setData] = useState<SefariaTextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Study preferences
  const [theme, setTheme] = useState<ThemeMode>('parchment');
  const [textZoom, setTextZoom] = useState<TextZoom>('md');
  const [bookmarks, setBookmarks] = useState<StudyBookmark[]>([]);
  const [history, setHistory] = useState<string[]>([]);

  // Layout state
  const [activeTab, setActiveTab] = useState<MobileTab>('gemara');
  const [focusedPanel, setFocusedPanel] = useState<FocusedPanel>('none');
  const [showPicker, setShowPicker] = useState(false);
  const [showVilnaModal, setShowVilnaModal] = useState(false);
  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [popoutCommentary, setPopoutCommentary] = useState<SefariaCommentary | null>(null);
  const [loadingDafYomi, setLoadingDafYomi] = useState(false);

  // AI state (persisted commentary translations/explanations + rich segment modes)
  const [aiTranslations, setAiTranslations] = useState<Record<string, string>>({});
  const [translatingRefs, setTranslatingRefs] = useState<Record<string, boolean>>({});
  const [aiExplanations, setAiExplanations] = useState<Record<string, string>>({});
  const [explainingRefs, setExplainingRefs] = useState<Record<string, boolean>>({});
  const [segmentModes, setSegmentModes] = useState<
    Record<string, Partial<Record<Exclude<AiStudyMode, 'flowchart'>, string>>>
  >({});
  const [flowchartsBySegment, setFlowchartsBySegment] = useState<
    Record<string, SugyaFlowchartData>
  >({});
  const [streamingModeBySegment, setStreamingModeBySegment] = useState<
    Record<string, AiStudyMode | null>
  >({});
  const [termLookups, setTermLookups] = useState<
    Record<string, { term: string; definition: string }>
  >({});
  const [definingTerm, setDefiningTerm] = useState(false);
  const [chatBySegment, setChatBySegment] = useState<Record<string, ChatTurn[]>>({});
  const [chatStreamingSegment, setChatStreamingSegment] = useState<string | null>(null);
  const [commChatByRef, setCommChatByRef] = useState<Record<string, ChatTurn[]>>({});
  const [commChatStreamingRef, setCommChatStreamingRef] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const hydratedRef = useRef(false);

  // Hydrate URL + localStorage asynchronously once on client mount
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      await Promise.resolve();
      if (cancelled) return;

      const params = new URLSearchParams(window.location.search);
      const shouldReset = params.get('reset') === '1';
      const urlRef = params.get('ref');
      const urlSeg = params.get('seg');
      const savedRef = localStorage.getItem(STORAGE_KEYS.ref);

      if (shouldReset) {
        localStorage.removeItem(STORAGE_KEYS.ref);
        setCurrentRef(initialRef);
        setSelectedIndex(0);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('reset');
        cleanUrl.searchParams.delete('ref');
        cleanUrl.searchParams.delete('seg');
        window.history.replaceState({}, '', cleanUrl.toString());
      } else if (urlRef && isValidRef(urlRef)) {
        setCurrentRef(normalizeRef(urlRef));
      } else if (savedRef && isValidRef(savedRef)) {
        setCurrentRef(normalizeRef(savedRef));
      }

      if (urlSeg) {
        const parsedSeg = parseInt(urlSeg, 10);
        if (!Number.isNaN(parsedSeg) && parsedSeg > 0) {
          setSelectedIndex(parsedSeg - 1);
        }
      }

      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === 'parchment' || savedTheme === 'light' || savedTheme === 'dark') {
        setTheme(savedTheme);
      }

      const savedZoom = localStorage.getItem(STORAGE_KEYS.zoom);
      if (savedZoom === 'sm' || savedZoom === 'md' || savedZoom === 'lg') {
        setTextZoom(savedZoom);
      }

      try {
        const rawBookmarks = localStorage.getItem(STORAGE_KEYS.bookmarks);
        if (rawBookmarks) setBookmarks(JSON.parse(rawBookmarks) as StudyBookmark[]);
      } catch {
        // Ignore malformed localStorage
      }

      try {
        const rawHistory = localStorage.getItem(STORAGE_KEYS.history);
        if (rawHistory) setHistory(JSON.parse(rawHistory) as string[]);
      } catch {
        // Ignore malformed localStorage
      }

      try {
        const rawAi = localStorage.getItem(STORAGE_KEYS.aiCache);
        if (rawAi) setAiTranslations(JSON.parse(rawAi) as Record<string, string>);
      } catch {
        // Ignore malformed localStorage
      }

      try {
        const rawExplain = localStorage.getItem(STORAGE_KEYS.aiExplainCache);
        if (rawExplain) setAiExplanations(JSON.parse(rawExplain) as Record<string, string>);
      } catch {
        // Ignore malformed localStorage
      }

      hydratedRef.current = true;
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [initialRef]);

  // Apply theme to <html>
  useEffect(() => {
    if (!isClient) return;
    document.documentElement.setAttribute('data-theme', theme);
    if (hydratedRef.current) {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    }
  }, [theme, isClient]);

  // Persist zoom, bookmarks, history, AI cache
  useEffect(() => {
    if (!isClient || !hydratedRef.current) return;
    localStorage.setItem(STORAGE_KEYS.zoom, textZoom);
  }, [textZoom, isClient]);

  useEffect(() => {
    if (!isClient || !hydratedRef.current) return;
    localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
  }, [bookmarks, isClient]);

  useEffect(() => {
    if (!isClient || !hydratedRef.current) return;
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
  }, [history, isClient]);

  useEffect(() => {
    if (!isClient || !hydratedRef.current) return;
    localStorage.setItem(STORAGE_KEYS.aiCache, JSON.stringify(aiTranslations));
  }, [aiTranslations, isClient]);

  useEffect(() => {
    if (!isClient || !hydratedRef.current) return;
    localStorage.setItem(STORAGE_KEYS.aiExplainCache, JSON.stringify(aiExplanations));
  }, [aiExplanations, isClient]);

  // Sync ref & segment to URL + localStorage
  useEffect(() => {
    if (!isClient || !hydratedRef.current || !isValidRef(currentRef)) return;
    localStorage.setItem(STORAGE_KEYS.ref, currentRef);
    const url = new URL(window.location.href);
    if (currentRef !== initialRef) {
      url.searchParams.set('ref', currentRef);
    } else {
      url.searchParams.delete('ref');
    }
    if (selectedIndex > 0) {
      url.searchParams.set('seg', String(selectedIndex + 1));
    } else {
      url.searchParams.delete('seg');
    }
    window.history.replaceState({}, '', url.toString());
  }, [currentRef, selectedIndex, initialRef, isClient]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Fetch Sefaria data + prefetch adjacent amudim
  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      if (!isValidRef(currentRef)) {
        setError(`"${currentRef}" is not a valid Talmud reference.`);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const result = await getTalmudText(currentRef);
        if (cancelled) return;
        setData(result);
        setError(null);
        setSelectedIndex((prev) =>
          result.he.length > 0 ? Math.min(prev, result.he.length - 1) : 0
        );
        setHistory((prev) => {
          const normalized = normalizeRef(result.ref);
          return [normalized, ...prev.filter((r) => r !== normalized)].slice(0, 12);
        });

        prefetchTalmudText(getAdjacentRef(currentRef, 'next'));
        prefetchTalmudText(getAdjacentRef(currentRef, 'prev'));
      } catch (err) {
        if (cancelled) return;
        console.error(err);
        setError('Failed to fetch Talmud text from Sefaria. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchData();
    return () => {
      cancelled = true;
    };
  }, [currentRef]);

  const navigateTo = useCallback((ref: string, segIdx = 0) => {
    const normalized = normalizeRef(ref);
    if (!isValidRef(normalized)) {
      setToast(`"${ref}" is outside the valid range for this tractate.`);
      return;
    }
    setSelectedIndex(segIdx);
    setCurrentRef(normalized);
  }, []);

  const prevRef = useMemo(() => getAdjacentRef(currentRef, 'prev'), [currentRef]);
  const nextRef = useMemo(() => getAdjacentRef(currentRef, 'next'), [currentRef]);
  const hbPdfUrl = useMemo(
    () => (data?.ref ? getHebrewBooksUrl(data.ref) : getHebrewBooksUrl(currentRef)),
    [data, currentRef]
  );

  const processedEnglish = useMemo(() => {
    if (!data?.text) return [];
    return data.text.map((line) => deTransliterate(line));
  }, [data]);

  const getCommentariesForSegment = useCallback(
    (index: number) => {
      if (!data?.commentary) return [];
      const segmentNum = index + 1;
      const normalizedRef = data.ref.replace(/\./g, ' ');
      const segmentRef = `${normalizedRef}:${segmentNum}`;

      return data.commentary.filter((c) => {
        if (!isDirectPageCommentary(c)) return false;
        const matchesAnchorRef = c.anchorRef === segmentRef;
        const matchesExpanded = c.anchorRefExpanded?.includes(segmentRef);
        const matchesAnchor = c.anchor === segmentRef || c.anchor?.startsWith(segmentRef);
        return matchesAnchorRef || matchesExpanded || matchesAnchor;
      });
    },
    [data]
  );

  const segmentCommentaries = useMemo(() => {
    const raw = getCommentariesForSegment(selectedIndex);
    return [...raw].sort((a, b) => {
      const dateA = a.compDate ? a.compDate[0] : 3000;
      const dateB = b.compDate ? b.compDate[0] : 3000;
      if (dateA !== dateB) return dateA - dateB;
      const numA = a.commentaryNum || 0;
      const numB = b.commentaryNum || 0;
      if (numA !== numB) return numA - numB;
      return a.index_title.localeCompare(b.index_title);
    });
  }, [selectedIndex, getCommentariesForSegment]);

  const segmentKey = data?.ref ? `${normalizeRef(data.ref)}:${selectedIndex}` : `${currentRef}:${selectedIndex}`;

  const buildSurroundingContext = useCallback(
    (includeAllCommentaries = false): SurroundingContextPayload => {
      if (!data) return {};
      const prevSegments = data.he
        .slice(Math.max(0, selectedIndex - 2), selectedIndex)
        .map((s) => stripHtml(s));
      const nextSegments = data.he
        .slice(selectedIndex + 1, selectedIndex + 3)
        .map((s) => stripHtml(s));

      const rashiItems = segmentCommentaries.filter((c) => classifyCommentary(c) === 'rashi');
      const rashiText = rashiItems.map((c) => stripHtml(c.he)).join(' | ').slice(0, 1200);

      const commentariesSummary = includeAllCommentaries
        ? segmentCommentaries
            .slice(0, 6)
            .map((c) => `[${getCommentaryTitle(c)}]: ${stripHtml(c.he).slice(0, 400)}`)
            .join('\n')
        : undefined;

      return {
        prevSegments,
        nextSegments,
        englishTranslation: data.text?.[selectedIndex]
          ? stripHtml(data.text[selectedIndex])
          : undefined,
        rashiText: rashiText || undefined,
        commentariesSummary: commentariesSummary || undefined,
      };
    },
    [data, selectedIndex, segmentCommentaries]
  );

  const handleRunStudyMode = useCallback(
    async (mode: AiStudyMode, force = false, selectedRefs?: string[]) => {
      if (!data?.he?.[selectedIndex]) return;

      if (mode === 'flowchart') {
        if (!force && flowchartsBySegment[segmentKey]) return;
        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;

        setStreamingModeBySegment((prev) => ({ ...prev, [segmentKey]: 'flowchart' }));
        try {
          const flowchart = await fetchSugyaFlowchart(
            {
              text: stripHtml(data.he[selectedIndex]),
              context: `${data.ref}:${selectedIndex + 1}`,
              surroundingContext: buildSurroundingContext(false),
            },
            controller.signal
          );
          setFlowchartsBySegment((prev) => ({ ...prev, [segmentKey]: flowchart }));
        } catch (err) {
          if ((err as Error).name !== 'AbortError') {
            const msg = err instanceof Error ? err.message : 'Flowchart generation failed';
            setToast(msg);
          }
        } finally {
          setStreamingModeBySegment((prev) => ({ ...prev, [segmentKey]: null }));
        }
        return;
      }

      if (!force && segmentModes[segmentKey]?.[mode]) return;

      let selectedCommentaries: SelectedCommentaryPayload[] | undefined;
      if (mode === 'compare') {
        const chosen = selectedRefs?.length
          ? segmentCommentaries.filter((c) => selectedRefs.includes(c.ref))
          : segmentCommentaries.slice(0, 2);
        if (chosen.length < 2) {
          setToast('Select at least 2 commentaries to compare.');
          return;
        }
        selectedCommentaries = chosen.map((c) => ({
          title: getCommentaryTitle(c),
          ref: c.ref,
          he: stripHtml(c.he),
          en: c.text ? stripHtml(c.text) : undefined,
        }));
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setStreamingModeBySegment((prev) => ({ ...prev, [segmentKey]: mode }));
      try {
        await streamAiAction(
          {
            action: mode,
            text: stripHtml(data.he[selectedIndex]),
            context: `${data.ref}:${selectedIndex + 1}`,
            surroundingContext: buildSurroundingContext(false),
            selectedCommentaries,
          },
          (accumulated) => {
            setSegmentModes((prev) => ({
              ...prev,
              [segmentKey]: { ...(prev[segmentKey] || {}), [mode]: accumulated },
            }));
          },
          controller.signal
        );
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const msg = err instanceof Error ? err.message : 'AI request failed';
          setToast(msg);
        }
      } finally {
        setStreamingModeBySegment((prev) => ({ ...prev, [segmentKey]: null }));
      }
    },
    [
      data,
      selectedIndex,
      segmentKey,
      segmentModes,
      flowchartsBySegment,
      segmentCommentaries,
      buildSurroundingContext,
    ]
  );

  const handleStopStream = useCallback(() => {
    abortControllerRef.current?.abort();
    setStreamingModeBySegment((prev) => ({ ...prev, [segmentKey]: null }));
  }, [segmentKey]);

  const handleDefineTerm = useCallback(
    async (term: string) => {
      if (!data?.he?.[selectedIndex]) return;
      setDefiningTerm(true);
      try {
        await streamAiAction(
          {
            action: 'define',
            term,
            text: stripHtml(data.he[selectedIndex]),
            context: `${data.ref}:${selectedIndex + 1}`,
          },
          (accumulated) => {
            setTermLookups((prev) => ({
              ...prev,
              [segmentKey]: { term, definition: accumulated },
            }));
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Term lookup failed';
        setToast(msg);
      } finally {
        setDefiningTerm(false);
      }
    },
    [data, selectedIndex, segmentKey]
  );

  const handleAskQuestion = useCallback(
    async (question: string) => {
      if (!data?.he?.[selectedIndex]) return;
      const priorHistory = chatBySegment[segmentKey] || [];
      const withUser: ChatTurn[] = [
        ...priorHistory,
        { role: 'user', content: question },
        { role: 'assistant', content: '' },
      ];
      setChatBySegment((prev) => ({ ...prev, [segmentKey]: withUser }));
      setChatStreamingSegment(segmentKey);

      try {
        await streamAiAction(
          {
            action: 'ask',
            question,
            history: priorHistory,
            text: stripHtml(data.he[selectedIndex]),
            context: `${data.ref}:${selectedIndex + 1}`,
            surroundingContext: buildSurroundingContext(true),
          },
          (accumulated) => {
            setChatBySegment((prev) => {
              const current = prev[segmentKey] || [];
              const updated = [...current];
              updated[updated.length - 1] = { role: 'assistant', content: accumulated };
              return { ...prev, [segmentKey]: updated };
            });
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Chavruta request failed';
        setToast(msg);
      } finally {
        setChatStreamingSegment(null);
      }
    },
    [data, selectedIndex, segmentKey, chatBySegment, buildSurroundingContext]
  );

  const handleAiTranslateCommentary = useCallback(
    async (comm: SefariaCommentary) => {
      if (aiTranslations[comm.ref]) return;
      setTranslatingRefs((prev) => ({ ...prev, [comm.ref]: true }));
      try {
        await streamAiAction(
          {
            action: 'translate',
            text: stripHtml(comm.he),
            context: comm.index_title,
            surroundingContext: data?.he?.[selectedIndex]
              ? {
                  prevSegments: [stripHtml(data.he[selectedIndex])],
                }
              : undefined,
          },
          (accumulated) => {
            setAiTranslations((prev) => ({ ...prev, [comm.ref]: accumulated }));
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Translation failed';
        setToast(`Translation failed: ${msg}`);
      } finally {
        setTranslatingRefs((prev) => ({ ...prev, [comm.ref]: false }));
      }
    },
    [aiTranslations, data, selectedIndex]
  );

  const handleAiExplainCommentary = useCallback(
    async (comm: SefariaCommentary, force = false) => {
      if (!force && aiExplanations[comm.ref]) return;
      setExplainingRefs((prev) => ({ ...prev, [comm.ref]: true }));
      try {
        await streamAiAction(
          {
            action: 'explain_commentary',
            text: stripHtml(comm.he),
            context: `${getCommentaryTitle(comm)} (${comm.ref})`,
            surroundingContext: data?.he?.[selectedIndex]
              ? {
                  prevSegments: [stripHtml(data.he[selectedIndex])],
                  englishTranslation: data.text?.[selectedIndex]
                    ? stripHtml(data.text[selectedIndex])
                    : undefined,
                  commentariesSummary: comm.text ? stripHtml(comm.text) : undefined,
                }
              : undefined,
          },
          (accumulated) => {
            setAiExplanations((prev) => ({ ...prev, [comm.ref]: accumulated }));
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Explanation failed';
        setToast(`Explanation failed: ${msg}`);
      } finally {
        setExplainingRefs((prev) => ({ ...prev, [comm.ref]: false }));
      }
    },
    [aiExplanations, data, selectedIndex]
  );

  const handleAskCommentaryQuestion = useCallback(
    async (comm: SefariaCommentary, question: string) => {
      const priorHistory = commChatByRef[comm.ref] || [];
      const withUser: ChatTurn[] = [
        ...priorHistory,
        { role: 'user', content: question },
        { role: 'assistant', content: '' },
      ];
      setCommChatByRef((prev) => ({ ...prev, [comm.ref]: withUser }));
      setCommChatStreamingRef(comm.ref);

      try {
        await streamAiAction(
          {
            action: 'ask',
            question,
            history: priorHistory,
            text: stripHtml(comm.he),
            context: `${getCommentaryTitle(comm)} (${comm.ref}) on ${data?.ref || currentRef}:${selectedIndex + 1}`,
            surroundingContext: {
              prevSegments: data?.he?.[selectedIndex]
                ? [stripHtml(data.he[selectedIndex])]
                : undefined,
              englishTranslation: data?.text?.[selectedIndex]
                ? stripHtml(data.text[selectedIndex])
                : undefined,
              commentariesSummary: aiExplanations[comm.ref]
                ? `Prior explanation of this commentary:\n${aiExplanations[comm.ref].slice(0, 1800)}`
                : undefined,
            },
          },
          (accumulated) => {
            setCommChatByRef((prev) => {
              const current = prev[comm.ref] || [];
              const updated = [...current];
              updated[updated.length - 1] = { role: 'assistant', content: accumulated };
              return { ...prev, [comm.ref]: updated };
            });
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Follow-up request failed';
        setToast(msg);
      } finally {
        setCommChatStreamingRef(null);
      }
    },
    [commChatByRef, data, currentRef, selectedIndex, aiExplanations]
  );

  const handleLoadDafYomi = useCallback(async () => {
    setLoadingDafYomi(true);
    const ref = await fetchDafYomiRef();
    setLoadingDafYomi(false);
    if (ref && isValidRef(ref)) {
      navigateTo(ref, 0);
      setToast(`Loaded today's Daf Yomi: ${ref}`);
    } else {
      setToast("Could not load today's Daf Yomi from Sefaria.");
    }
  }, [navigateTo]);

  const normalizedCurrent = data?.ref ? normalizeRef(data.ref) : normalizeRef(currentRef);
  const isBookmarked = bookmarks.some(
    (b) => b.ref === normalizedCurrent && b.segmentIndex === selectedIndex
  );

  const handleToggleBookmark = useCallback(() => {
    const preview = data?.he?.[selectedIndex]
      ? stripHtml(data.he[selectedIndex]).slice(0, 70)
      : normalizedCurrent;

    setBookmarks((prev) => {
      const exists = prev.some(
        (b) => b.ref === normalizedCurrent && b.segmentIndex === selectedIndex
      );
      if (exists) {
        return prev.filter(
          (b) => !(b.ref === normalizedCurrent && b.segmentIndex === selectedIndex)
        );
      }
      return [
        {
          ref: normalizedCurrent,
          segmentIndex: selectedIndex,
          preview,
          savedAt: Date.now(),
        },
        ...prev,
      ];
    });
  }, [data, selectedIndex, normalizedCurrent]);

  const handleResetHome = useCallback(() => {
    setError(null);
    setSelectedIndex(0);
    setCurrentRef(initialRef);
    localStorage.setItem(STORAGE_KEYS.ref, initialRef);
    const url = new URL(window.location.href);
    url.searchParams.delete('ref');
    url.searchParams.delete('seg');
    window.history.replaceState({}, '', url.toString());
    setToast(`Reset to ${initialRef}`);
  }, [initialRef]);

  const handleClearSession = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.ref);
    localStorage.removeItem(STORAGE_KEYS.history);
    localStorage.removeItem(STORAGE_KEYS.aiCache);
    localStorage.removeItem(STORAGE_KEYS.aiExplainCache);
    setHistory([]);
    setAiTranslations({});
    setAiExplanations({});
    setSegmentModes({});
    setFlowchartsBySegment({});
    setTermLookups({});
    setChatBySegment({});
    setCommChatByRef({});
    setError(null);
    setSelectedIndex(0);
    setCurrentRef(initialRef);
    const url = new URL(window.location.href);
    url.searchParams.delete('ref');
    url.searchParams.delete('seg');
    window.history.replaceState({}, '', url.toString());
    setToast('Cleared saved page, history, and AI cache (bookmarks kept).');
  }, [initialRef]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPicker((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        setShowPicker(false);
        setShowVilnaModal(false);
        setShowSourcesModal(false);
        setPopoutCommentary(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (inInput || showPicker || showVilnaModal || showSourcesModal || popoutCommentary) return;

      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setSelectedIndex((idx) =>
          data?.he ? Math.min(data.he.length - 1, idx + 1) : idx
        );
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSelectedIndex((idx) => Math.max(0, idx - 1));
      } else if (e.key === 'ArrowLeft' && prevRef) {
        e.preventDefault();
        navigateTo(prevRef, 0);
      } else if (e.key === 'ArrowRight' && nextRef) {
        e.preventDefault();
        navigateTo(nextRef, 0);
      } else if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setActiveTab('translation');
        void handleRunStudyMode('explain');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, prevRef, nextRef, showPicker, showVilnaModal, showSourcesModal, popoutCommentary, navigateTo, handleRunStudyMode]);

  const cycleTheme = () => {
    setTheme((prev) =>
      prev === 'parchment' ? 'light' : prev === 'light' ? 'dark' : 'parchment'
    );
  };

  const cycleZoom = () => {
    setTextZoom((prev) => (prev === 'sm' ? 'md' : prev === 'md' ? 'lg' : 'sm'));
  };

  const gemaraFontClass =
    textZoom === 'sm'
      ? 'text-lg sm:text-xl'
      : textZoom === 'md'
        ? 'text-xl sm:text-2xl'
        : 'text-2xl sm:text-3xl';

  const englishFontClass =
    textZoom === 'sm'
      ? 'text-sm sm:text-base'
      : textZoom === 'md'
        ? 'text-base sm:text-lg'
        : 'text-lg sm:text-xl';

  const panelBasis = (panel: 'gemara' | 'translation' | 'commentary') => {
    if (focusedPanel === 'none') return 'lg:flex-[1_1_33.33%]';
    if (focusedPanel === panel) return 'lg:flex-[1_1_58%] z-10';
    return 'lg:flex-[1_1_21%] opacity-55 hover:opacity-100 cursor-pointer';
  };

  if (loading && !data) {
    return (
      <div
        className="flex flex-col items-center justify-center h-full gap-3"
        style={{ backgroundColor: 'var(--bg-app)' }}
      >
        <div
          className="animate-spin rounded-full h-10 w-10 border-2 border-t-transparent"
          style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
        />
        <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
          Loading {currentRef}...
        </span>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col h-full w-full overflow-hidden relative"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <StudyHeader
        currentRef={data?.ref || currentRef}
        heRef={data?.heRef}
        hasPrev={Boolean(prevRef)}
        hasNext={Boolean(nextRef)}
        isBookmarked={isBookmarked}
        loadingDafYomi={loadingDafYomi}
        hasHbPdf={Boolean(data)}
        theme={theme}
        textZoom={textZoom}
        onOpenPicker={() => setShowPicker(true)}
        onPrevAmud={() => prevRef && navigateTo(prevRef, 0)}
        onNextAmud={() => nextRef && navigateTo(nextRef, 0)}
        onLoadDafYomi={() => void handleLoadDafYomi()}
        onToggleBookmark={handleToggleBookmark}
        onOpenVilna={() => setShowVilnaModal(true)}
        onCycleTheme={cycleTheme}
        onCycleZoom={cycleZoom}
        onResetHome={handleResetHome}
        onClearSession={handleClearSession}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm">
          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
              color: 'var(--text-primary)',
            }}
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="flex-1">{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          className="mx-3 mt-3 p-3.5 rounded-xl border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
          }}
        >
          <span className="font-medium">{error}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                navigateTo('Berakhot 2a', 0);
              }}
              className="px-3 py-1.5 rounded-lg font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Reset to Berakhot 2a
            </button>
            <button
              type="button"
              onClick={() => setError(null)}
              className="px-2.5 py-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Mobile Tab Bar */}
      <nav
        className="lg:hidden flex border-b flex-shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {(
          [
            { id: 'gemara', label: 'גמרא' },
            { id: 'translation', label: 'Study & AI' },
            { id: 'commentary', label: `Commentaries (${segmentCommentaries.length})` },
          ] as const
        ).map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className="flex-1 py-3 text-[11px] font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer"
              style={{
                borderColor: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Mobile Active Segment Context Strip (keeps Hebrew visible on Study/Commentaries tabs) */}
      {activeTab !== 'gemara' && data?.he?.[selectedIndex] && (
        <div
          className="lg:hidden border-b px-3 py-2 flex items-center justify-between gap-2 flex-shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              disabled={selectedIndex === 0}
              onClick={() => setSelectedIndex((i) => Math.max(0, i - 1))}
              className="p-1 rounded border disabled:opacity-30 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Previous segment"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono px-1" style={{ color: 'var(--text-muted)' }}>
              {selectedIndex + 1}/{data.he.length}
            </span>
            <button
              type="button"
              disabled={selectedIndex >= data.he.length - 1}
              onClick={() => setSelectedIndex((i) => Math.min(data.he.length - 1, i + 1))}
              className="p-1 rounded border disabled:opacity-30 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Next segment"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div
            dir="rtl"
            className="font-hebrew text-sm truncate flex-1 text-right cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
            onClick={() => setActiveTab('gemara')}
            dangerouslySetInnerHTML={{ __html: data.he[selectedIndex] }}
          />
        </div>
      )}

      {/* Main 3-Column Study Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden flex-col lg:flex-row">
        {/* Pane 1: Gemara (Hebrew/Aramaic) */}
        <section
          dir="rtl"
          className={`flex-col border-b lg:border-b-0 lg:border-r min-h-0 relative transition-all duration-300 ${
            activeTab === 'gemara' ? 'flex flex-1' : 'hidden lg:flex'
          } ${panelBasis('gemara')}`}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
          onClick={() => {
            if (focusedPanel !== 'none' && focusedPanel !== 'gemara') {
              setFocusedPanel('gemara');
            }
          }}
        >
          <div
            className="px-4 py-2.5 border-b flex-shrink-0 flex items-center justify-between"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2">
              <h2
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                גמרא · Gemara
              </h2>
              <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                ({data?.he.length || 0})
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFocusedPanel(focusedPanel === 'gemara' ? 'none' : 'gemara');
              }}
              className="hidden lg:inline-flex p-1.5 rounded hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              title={focusedPanel === 'gemara' ? 'Restore Split Layout' : 'Focus Gemara'}
            >
              {focusedPanel === 'gemara' ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto study-scroll p-3 sm:p-4 space-y-2">
            {data?.he.map((heLine, index) => {
              const isSelected = selectedIndex === index;
              return (
                <div
                  key={index}
                  onClick={() => setSelectedIndex(index)}
                  className="p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer relative"
                  style={{
                    backgroundColor: isSelected ? 'var(--bg-active)' : 'transparent',
                    borderColor: isSelected ? 'var(--accent)' : 'transparent',
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className="text-[10px] font-mono mt-1.5 px-1.5 py-0.5 rounded flex-shrink-0"
                      style={{
                        backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-muted)',
                        color: isSelected ? '#ffffff' : 'var(--text-muted)',
                      }}
                    >
                      {index + 1}
                    </span>
                    <div
                      className={`font-hebrew leading-[1.85] flex-1 ${gemaraFontClass}`}
                      style={{ color: 'var(--text-primary)' }}
                      dangerouslySetInnerHTML={{ __html: heLine }}
                    />
                  </div>

                  {/* Quick mobile action strip on selected segment */}
                  {isSelected && (
                    <div
                      dir="ltr"
                      className="lg:hidden mt-3 pt-2.5 border-t flex items-center justify-end gap-2"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveTab('translation');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-emerald-soft)',
                          color: 'var(--accent-emerald)',
                        }}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Study &amp; AI</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveTab('commentary');
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Commentaries ({segmentCommentaries.length})
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {loading && (
            <div className="absolute inset-0 bg-black/10 backdrop-blur-[1px] flex items-center justify-center z-20">
              <div
                className="animate-spin rounded-full h-8 w-8 border-2 border-t-transparent"
                style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
              />
            </div>
          )}
        </section>

        {/* Pane 2: Translation & Sugya-Aware AI Study */}
        <section
          className={`flex-col border-b lg:border-b-0 lg:border-r min-h-0 transition-all duration-300 ${
            activeTab === 'translation' ? 'flex flex-1' : 'hidden lg:flex'
          } ${panelBasis('translation')}`}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
          onClick={() => {
            if (focusedPanel !== 'none' && focusedPanel !== 'translation') {
              setFocusedPanel('translation');
            }
          }}
        >
          <div
            className="px-4 py-2.5 border-b flex-shrink-0 flex items-center justify-between"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h2
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--text-muted)' }}
            >
              Translation &amp; AI Study · Seg {selectedIndex + 1}
            </h2>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFocusedPanel(focusedPanel === 'translation' ? 'none' : 'translation');
              }}
              className="hidden lg:inline-flex p-1.5 rounded hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              title={focusedPanel === 'translation' ? 'Restore Split Layout' : 'Focus Study Pane'}
            >
              {focusedPanel === 'translation' ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto study-scroll p-4 sm:p-6 space-y-6">
            <div>
              <div
                className="text-[10px] font-bold uppercase tracking-widest mb-2.5 flex items-center gap-2"
                style={{ color: 'var(--accent)' }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
                <span>Sefaria Translation</span>
              </div>
              <div
                className={`font-study-en leading-[1.75] ${englishFontClass}`}
                style={{ color: 'var(--text-primary)' }}
                dangerouslySetInnerHTML={{
                  __html:
                    processedEnglish[selectedIndex] ||
                    'No English translation available for this segment.',
                }}
              />
            </div>

            <AiAssistantPanel
              refName={data?.ref || currentRef}
              segmentIndex={selectedIndex}
              textZoom={textZoom}
              commentaries={segmentCommentaries}
              outputs={segmentModes[segmentKey] || {}}
              flowchart={flowchartsBySegment[segmentKey] || null}
              streamingMode={streamingModeBySegment[segmentKey] || null}
              termResult={termLookups[segmentKey] || null}
              definingTerm={definingTerm}
              chatHistory={chatBySegment[segmentKey] || []}
              chatStreaming={chatStreamingSegment === segmentKey}
              onRunMode={(mode, force, selectedRefs) =>
                void handleRunStudyMode(mode, force, selectedRefs)
              }
              onStopStream={handleStopStream}
              onDefineTerm={(term) => void handleDefineTerm(term)}
              onAskQuestion={(q) => void handleAskQuestion(q)}
            />
          </div>
        </section>

        {/* Pane 3: Commentaries */}
        <CommentaryPane
          commentaries={segmentCommentaries}
          textZoom={textZoom}
          focusedPanel={focusedPanel}
          aiTranslations={aiTranslations}
          translatingRefs={translatingRefs}
          aiExplanations={aiExplanations}
          explainingRefs={explainingRefs}
          commChatByRef={commChatByRef}
          commChatStreamingRef={commChatStreamingRef}
          className={`${activeTab === 'commentary' ? 'flex flex-1' : 'hidden lg:flex'} ${panelBasis(
            'commentary'
          )}`}
          onToggleFocus={() =>
            setFocusedPanel(focusedPanel === 'commentary' ? 'none' : 'commentary')
          }
          onFocusClick={() => {
            if (focusedPanel !== 'none' && focusedPanel !== 'commentary') {
              setFocusedPanel('commentary');
            }
          }}
          onAiTranslate={(comm) => void handleAiTranslateCommentary(comm)}
          onAiExplain={(comm, force) => void handleAiExplainCommentary(comm, force)}
          onAskCommentary={(comm, q) => void handleAskCommentaryQuestion(comm, q)}
          onPopout={(comm) => setPopoutCommentary(comm)}
        />
      </div>

      {/* Slim Attribution Footer Bar (Sefaria + Active Text License) */}
      <footer
        className="flex-shrink-0 border-t px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2 text-[10px] sm:text-[11px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          <span>
            Source texts provided by{' '}
            <a
              href="https://www.sefaria.org"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:opacity-80"
              style={{ color: 'var(--text-secondary)' }}
            >
              Sefaria
            </a>
          </span>
          {data?.versionTitle && (
            <span className="hidden md:inline truncate">
              · {data.versionTitle}
              {data.license ? ` (${data.license})` : ''}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowSourcesModal(true)}
          className="font-medium underline hover:opacity-80 flex-shrink-0 cursor-pointer"
          style={{ color: 'var(--accent)' }}
        >
          Sources &amp; Licenses
        </button>
      </footer>

      {showPicker && (
        <ReferenceModal
          isOpen={showPicker}
          currentRef={data?.ref || currentRef}
          history={history}
          bookmarks={bookmarks}
          onClose={() => setShowPicker(false)}
          onNavigate={(ref, seg) => navigateTo(ref, seg ?? 0)}
          onRemoveBookmark={(ref, seg) =>
            setBookmarks((prev) =>
              prev.filter((b) => !(b.ref === ref && b.segmentIndex === seg))
            )
          }
          onClearHistory={() => {
            setHistory([]);
            localStorage.removeItem(STORAGE_KEYS.history);
          }}
          onLoadDafYomi={() => void handleLoadDafYomi()}
        />
      )}

      {showVilnaModal && (
        <VilnaModal
          isOpen={showVilnaModal}
          refLabel={data?.ref || currentRef}
          data={data}
          selectedIndex={selectedIndex}
          hbUrl={hbPdfUrl}
          onClose={() => setShowVilnaModal(false)}
          onSelectSegment={(idx) => setSelectedIndex(idx)}
        />
      )}

      {showSourcesModal && (
        <SourcesModal
          isOpen={showSourcesModal}
          data={data}
          currentRef={data?.ref || currentRef}
          onClose={() => setShowSourcesModal(false)}
        />
      )}

      {popoutCommentary && (
        <CommentaryModal
          comm={popoutCommentary}
          aiTranslation={aiTranslations[popoutCommentary.ref]}
          isTranslating={Boolean(translatingRefs[popoutCommentary.ref])}
          aiExplanation={aiExplanations[popoutCommentary.ref]}
          isExplaining={Boolean(explainingRefs[popoutCommentary.ref])}
          followUpHistory={commChatByRef[popoutCommentary.ref] || []}
          followUpStreaming={commChatStreamingRef === popoutCommentary.ref}
          onClose={() => setPopoutCommentary(null)}
          onAiTranslate={(comm) => void handleAiTranslateCommentary(comm)}
          onAiExplain={(comm, force) => void handleAiExplainCommentary(comm, force)}
          onAskFollowUp={(comm, q) => void handleAskCommentaryQuestion(comm, q)}
        />
      )}
    </div>
  );
}
