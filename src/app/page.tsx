import TalmudViewer from "@/components/TalmudViewer";

export default function Home() {
  return (
    <main className="h-dvh w-full overflow-hidden flex flex-col">
      <TalmudViewer initialRef="Berakhot 2a" />
    </main>
  );
}
