import { NextRequest } from "next/server";
import { devRobleMutation } from "@/lib/roble/dev-write";
import { markRobleThreadRead } from "@/lib/roble/messages";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return devRobleMutation(request, async ({ config, token, identity }) => ({
    marked: await markRobleThreadRead(config, token, identity, id),
  }));
}
