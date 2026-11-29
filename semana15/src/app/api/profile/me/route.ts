import { NextRequest } from "next/server";
import { devRobleRead } from "@/lib/roble/dev-read";
import { readRobleRows } from "@/lib/roble/own-projects";
import { devRobleMutation } from "@/lib/roble/dev-write";
import { profileForOwner, publicProfileFields, saveOwnProfile } from "@/lib/roble/profile-write";
import { readOwnTrajectory } from "@/lib/roble/trajectory";

export async function GET(request: NextRequest) {
  return devRobleRead(request, async (config, token, userId) => {
    const [profiles, trajectory] = await Promise.all([
      readRobleRows(config, token, "user_profiles", { userId }),
      readOwnTrajectory(config, token, userId),
    ]);
    const profile = profileForOwner(profiles, userId);
    return {
      profile: profile ? publicProfileFields(profile) : null,
      stats: trajectory.summary,
    };
  });
}

export async function PATCH(request: NextRequest) {
  return devRobleMutation(request, async ({ config, token, identity }, body) => ({ profile: await saveOwnProfile(config, token, identity, body) }));
}
