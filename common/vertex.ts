import { getTagValue, hasNameValueTag, unixNow } from "applesauce-core/helpers";
import { onlyEvents, Relay } from "applesauce-relay";
import { type ISigner } from "applesauce-signers";
import type { ProfilePointer } from "nostr-tools/nip19";
import {
  combineLatest,
  filter,
  firstValueFrom,
  map,
  Subscription,
  take,
} from "rxjs";
import { VERTEX_RELAY, VERTEX_SEARCH_KIND } from "./const.js";

export type SortMethod =
  | "globalPagerank"
  | "personalizedPagerank"
  | "followerCount";

export class Vertex {
  private relay: Relay;
  private signer: ISigner;

  private sub: Subscription;

  constructor(signer: ISigner) {
    this.signer = signer;
    this.relay = new Relay(VERTEX_RELAY);

    // Automatically authenticate to the relay when a challenge is received
    this.sub = combineLatest([
      this.relay.challenge$,
      this.relay.authenticated$,
    ]).subscribe(([challenge, authenticated]) => {
      if (challenge && !authenticated) {
        console.info("[VERTEX] Authenticating to relay");
        this.relay.authenticate(this.signer);
      }
    });
  }

  /** Lookup user profiles by search query */
  async lookupProfiles(
    query: string,
    sortMethod: SortMethod = "globalPagerank",
    limit: number = 10,
  ): Promise<ProfilePointer[]> {
    // Create request
    const request = await this.signer.signEvent({
      kind: VERTEX_SEARCH_KIND,
      tags: [
        ["param", "search", query],
        ["param", "limit", limit.toString()],
        ["param", "source", await this.signer.getPublicKey()],
        ["param", "sort", sortMethod],
      ],
      created_at: unixNow(),
      content: "",
    });

    // send request
    await this.relay.publish(request);

    // Wait for response
    const response = await firstValueFrom(
      this.relay
        .subscription({
          kinds: [VERTEX_SEARCH_KIND + 1000, 7000],
          "#e": [request.id],
          "#p": [request.pubkey],
        })
        .pipe(
          onlyEvents(),
          // Only select response events
          filter((event) => hasNameValueTag(event, "e", request.id)),
          // Only accept error events for response
          filter((event) =>
            event.kind === 7000
              ? getTagValue(event, "status") === "error"
              : true,
          ),
        ),
    );

    const error =
      response.kind === 7000
        ? response.tags.find((t) => t[0] === "status" && t[1] === "error")?.[2]
        : undefined;

    // Throw vertex error
    if (error) throw new Error(error);

    const pointers = (
      JSON.parse(response.content) as { pubkey: string; rank: number }[]
    )
      // Sort by rank descending
      .sort((a, b) => b.rank - a.rank)
      // Convert to profile pointers
      .map(({ pubkey }) => ({
        pubkey,
        relays: [VERTEX_RELAY],
      }));

    return pointers;
  }

  /** Method to get credit balance on vertex */
  async getCreditBalance(): Promise<number> {
    return firstValueFrom(
      this.relay.request({ kinds: [22243] }).pipe(
        take(1),
        map((e) => {
          const tag = e.tags.find((t) => t[0] === "credits");
          if (!tag) throw new Error("No credits tag found");
          return parseInt(tag?.[1] || "0");
        }),
      ),
    );
  }

  /** Close the connection to the relay */
  close() {
    this.sub.unsubscribe();
    this.relay.close();
  }
}
