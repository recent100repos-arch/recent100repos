import Board from "@/components/Board.tsx";
export const metadata = { alternates: { canonical: "/" } };
export default function Page() {
  return <Board window="12m" />;
}
