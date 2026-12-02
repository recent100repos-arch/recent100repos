import Board from "@/components/Board.tsx";
export const metadata = {
  title: "Recent 100: top new repos of the last 30 days",
  description: "The 100 most-starred GitHub repos created in the last 30 days, ranked by stars and refreshed daily.",
  alternates: { canonical: "/30d" },
};
export default function Page() {
  return <Board window="30d" />;
}
