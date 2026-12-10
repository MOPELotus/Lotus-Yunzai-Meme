import { protocolBusinessSession, type ProtocolBusinessContext } from "../../lib/protocol-business-session.ts";

export interface MemeIdentityContext extends ProtocolBusinessContext {
  readonly user_id?: number;
}

/** Public rendering identity only: never authorizes a private account or a QQ avatar lookup. */
export function memeActor(context: MemeIdentityContext | undefined): number | string | undefined {
  if (!context) return;
  if (context.protocolMessage !== undefined || context.profileOwner !== undefined) {
    const session = protocolBusinessSession(context);
    return session?.current() ? session.actorKey : undefined;
  }
  const id = context.user_id;
  return Number.isSafeInteger(id) && (id ?? 0) > 0 ? id : undefined;
}
export function memeSignal(context: MemeIdentityContext, signal?: AbortSignal): AbortSignal {
  const session = protocolBusinessSession(context);
  if ((context.protocolMessage !== undefined || context.profileOwner !== undefined) && !session) return AbortSignal.abort(new DOMException("meme-session-invalid", "AbortError"));
  return AbortSignal.any([...(signal ? [signal] : []), ...(session ? [session.signal] : [])]);
}
