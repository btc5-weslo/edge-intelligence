import { NextRequest, NextResponse } from "next/server";
import { GLOSSARY, PLAYBOOK } from "@/lib/playbook";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").toLowerCase();
  const articles = q
    ? PLAYBOOK.filter((a) => `${a.title} ${a.section} ${a.body.join(" ")}`.toLowerCase().includes(q))
    : PLAYBOOK;
  const glossary = q ? GLOSSARY.filter((g) => `${g.term} ${g.def}`.toLowerCase().includes(q)) : GLOSSARY;
  return NextResponse.json({ articles, glossary });
}
