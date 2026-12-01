'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDown, ChevronDown, ChevronUp } from 'lucide-react';
import { FlowchartNodeType, SugyaFlowchartData, SugyaFlowchartNode } from './types';
import { BidiText } from './BidiMarkdown';

interface SugyaFlowchartProps {
  data: SugyaFlowchartData;
}

const NODE_STYLE: Record<
  FlowchartNodeType,
  { label: string; border: string; badgeBg: string; badgeText: string }
> = {
  mishnah: {
    label: 'Source / Premise',
    border: '#d97706',
    badgeBg: 'rgba(217, 119, 6, 0.14)',
    badgeText: '#b45309',
  },
  question: {
    label: 'Question (קושיא)',
    border: '#e11d48',
    badgeBg: 'rgba(225, 29, 72, 0.12)',
    badgeText: '#be123c',
  },
  proof: {
    label: 'Proof / Logic',
    border: '#4f46e5',
    badgeBg: 'rgba(79, 70, 229, 0.12)',
    badgeText: '#4338ca',
  },
  refutation: {
    label: 'Refutation (פירכא)',
    border: '#c2410c',
    badgeBg: 'rgba(194, 65, 12, 0.12)',
    badgeText: '#c2410c',
  },
  answer: {
    label: 'Answer (תירוץ)',
    border: '#059669',
    badgeBg: 'rgba(5, 150, 105, 0.13)',
    badgeText: '#047857',
  },
  conclusion: {
    label: 'Conclusion (מסקנה)',
    border: '#0d9488',
    badgeBg: 'rgba(13, 148, 136, 0.14)',
    badgeText: '#0f766e',
  },
};

interface LevelRow {
  nodes: SugyaFlowchartNode[];
  incomingLabels: Record<string, string | undefined>;
}

function buildTopologicalLevels(data: SugyaFlowchartData): LevelRow[] {
  const nodeMap = new Map<string, SugyaFlowchartNode>();
  for (const n of data.nodes) nodeMap.set(n.id, n);

  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, Array<{ to: string; label?: string }>>();
  const incomingLabel = new Map<string, string | undefined>();

  for (const n of data.nodes) {
    inDegree.set(n.id, 0);
    outgoing.set(n.id, []);
  }

  for (const e of data.edges) {
    if (!nodeMap.has(e.from) || !nodeMap.has(e.to) || e.from === e.to) continue;
    outgoing.get(e.from)?.push({ to: e.to, label: e.label });
    inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
    if (e.label && !incomingLabel.has(e.to)) {
      incomingLabel.set(e.to, e.label);
    }
  }

  const levels: LevelRow[] = [];
  const visited = new Set<string>();
  let currentIds = data.nodes
    .filter((n) => (inDegree.get(n.id) || 0) === 0)
    .map((n) => n.id);

  if (currentIds.length === 0 && data.nodes.length > 0) {
    currentIds = [data.nodes[0].id];
  }

  while (currentIds.length > 0) {
    const rowNodes: SugyaFlowchartNode[] = [];
    const rowLabels: Record<string, string | undefined> = {};
    const nextSet = new Set<string>();

    for (const id of currentIds) {
      if (visited.has(id)) continue;
      const node = nodeMap.get(id);
      if (!node) continue;
      visited.add(id);
      rowNodes.push(node);
      rowLabels[id] = incomingLabel.get(id);

      for (const edge of outgoing.get(id) || []) {
        const remaining = (inDegree.get(edge.to) || 1) - 1;
        inDegree.set(edge.to, remaining);
        if (remaining <= 0 && !visited.has(edge.to)) {
          nextSet.add(edge.to);
        }
      }
    }

    if (rowNodes.length > 0) {
      levels.push({ nodes: rowNodes, incomingLabels: rowLabels });
    }
    currentIds = Array.from(nextSet);
  }

  // Append any unvisited nodes (e.g. if a cycle occurred) so nothing is dropped
  const leftovers = data.nodes.filter((n) => !visited.has(n.id));
  if (leftovers.length > 0) {
    levels.push({ nodes: leftovers, incomingLabels: {} });
  }

  return levels;
}

export function SugyaFlowchart({ data }: SugyaFlowchartProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const levels = useMemo(() => buildTopologicalLevels(data), [data]);

  return (
    <div className="space-y-4">
      {/* Flowchart Title & Overview */}
      <div className="space-y-1">
        <h4 className="font-study-en font-semibold text-base" style={{ color: 'var(--text-primary)' }}>
          <BidiText text={data.title} />
        </h4>
        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <BidiText text={data.summary} />
        </p>
      </div>

      {/* Levels & Connectors */}
      <div className="space-y-1">
        {levels.map((level, levelIdx) => {
          const isBranch = level.nodes.length > 1;
          return (
            <React.Fragment key={levelIdx}>
              {levelIdx > 0 && (
                <div className="flex items-center justify-center py-1">
                  <div className="flex flex-col items-center">
                    <div
                      className="w-0.5 h-3"
                      style={{ backgroundColor: 'var(--border-strong)' }}
                    />
                    <ArrowDown className="w-3.5 h-3.5 -mt-1" style={{ color: 'var(--text-muted)' }} />
                  </div>
                </div>
              )}

              <div
                className={
                  isBranch
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                    : 'flex flex-col'
                }
              >
                {level.nodes.map((node) => {
                  const style = NODE_STYLE[node.type] || NODE_STYLE.answer;
                  const isOpen = expandedId === node.id;
                  const edgeLabel = level.incomingLabels[node.id];

                  return (
                    <div key={node.id} className="flex flex-col">
                      {edgeLabel && (
                        <div className="flex justify-center mb-1">
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <BidiText text={edgeLabel} />
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : node.id)}
                        className="w-full text-left rounded-xl border p-3 transition-all cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: isOpen ? style.border : 'var(--border-subtle)',
                          borderLeftWidth: '4px',
                          borderLeftColor: style.border,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-[11px] font-bold px-2 py-0.5 rounded-md font-hebrew"
                              style={{
                                backgroundColor: style.badgeBg,
                                color: style.badgeText,
                              }}
                            >
                              <bdi dir="rtl">{node.hebrewLabel}</bdi>
                            </span>
                            <span
                              className="text-xs sm:text-sm font-semibold"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              <BidiText text={node.title} />
                            </span>
                          </div>
                          <span className="flex-shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {isOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </div>

                        <p
                          className="text-xs sm:text-sm leading-relaxed mt-1.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <BidiText text={node.summary} />
                        </p>

                        {isOpen && node.detail && (
                          <div
                            className="mt-2.5 pt-2.5 border-t text-xs sm:text-sm leading-relaxed"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <BidiText text={node.detail} />
                          </div>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Compact Legend */}
      <div
        className="pt-2 border-t flex flex-wrap gap-2 text-[10px]"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
      >
        <span>Click any step to expand details</span>
      </div>
    </div>
  );
}
