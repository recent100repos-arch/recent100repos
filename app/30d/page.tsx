import Board from "@/components/Board.tsx";
export const metadata = { title: "Recent 100: top new repos of the last 30 days" };
export default function Page() {
  return <Board window="30d" />;
}
