"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ProductEvent from "../admin/ProductEvent";
import BrandMark from "../brand/BrandMark";
import GradientDefs from "../layout/GradientDefs";
import ThemeToggle from "../layout/ThemeToggle";
import AccountSettings from "./AccountSettings";
import DeleteAccountDialog from "./DeleteAccountDialog";
import GuestFeedbackCard from "./GuestFeedbackCard";
import InvitationRitualFlow from "./beta/InvitationRitualFlow";
import MyJourneyPage from "./beta/MyJourneyPage";
import type { SpaceProfileAction } from "./beta/SpaceBetaHeader";
import OrderCardFlow from "./beta/OrderCardFlow";
import PerfumeOilFlow from "./beta/PerfumeOilFlow";
import StatesExplorePage from "./StatesExplorePage";
import SpaceNotificationsDropdown, { useSpaceNotifications } from "./beta/SpaceNotificationsDropdown";
import { getWorld, HospitalityWorld, worldDetails } from "../../lib/worlds";
import {
  asProfileReminderFrequency,
  persistSpaceState,
  type ProfileReminderFrequency,
  type SpaceState,
} from "../../lib/space-state";
import { buildDashboardSpaceState, signOutToLogin, type PrivateSpaceSnapshot } from "../../lib/space-state-sync";
import type { AccountSummary, CardOrder, CommunityCircleEvent, ConnectedStay } from "../../lib/space-data";
import type { SpaceUiVersion } from "../../lib/space-ui-version";
import { dashboardWorldNumber } from "../../lib/space-active-world";
import { persistDiscoveryProfile } from "../../lib/discovery-persist";
import { trackProductEvent } from "../../lib/product-events";
import { zodiacFromDateOfBirth } from "../../lib/zodiac";

type ProfileMenu = "account" | "journey" | "orders" | "stays" | "events" | "reminders" | "legal" | "delete" | null;
type Flow = "order" | "ritual" | "oil" | "action" | "circle" | "delete" | null;
type CardStatus = NonNullable<SpaceState["cardStatus"]>;

const CATEGORY_LABELS: Record<CommunityCircleEvent["category"], string> = {
  event: "Event",
  invite: "Guest invitation",
  news: "News",
};

const CATEGORY_ACTIONS: Record<"event" | "invite", string> = {
  event: "Reserve my place",
  invite: "Accept invitation",
};

const CATEGORY_DONE: Record<"event" | "invite", string> = {
  event: "Place reserved",
  invite: "Invitation accepted",
};

export type SpaceEntryProps = {
  account: AccountSummary;
  stays: ConnectedStay[];
  activeStayId?: string;
  initialOrders?: CardOrder[];
  circleEvents?: CommunityCircleEvent[];
  initialRsvps?: Record<string, boolean>;
  initialState?: Pick<SpaceState, "recommended" | "chosen" | "dateOfBirth">;
  initialSpaceSnapshot?: PrivateSpaceSnapshot | null;
  uiVersion?: SpaceUiVersion;
  onUiVersionChange?: (version: SpaceUiVersion) => void;
};

export default function SpaceEntry({
  account: initialAccount,
  stays,
  activeStayId,
  initialOrders = [],
  circleEvents = [],
  initialRsvps = {},
  initialState = {},
  initialSpaceSnapshot = null,
  uiVersion = "new",
  onUiVersionChange,
}: SpaceEntryProps) {
  const [account, setAccount] = useState(initialAccount);
  const [state, setState] = useState<SpaceState>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<ProfileMenu>(null);
  const [flow, setFlow] = useState<Flow>(null);
  const [circleDetail, setCircleDetail] = useState<string | null>(null);
  const [exploreOpen, setExploreOpen] = useState(false);
  const connectedStay = stays.find((stay) => stay.id === activeStayId) || stays[0];

  useEffect(() => {
    const next = buildDashboardSpaceState({
      initialState,
      initialSpaceSnapshot,
      initialRsvps,
      initialOrders,
      stays,
      activeStayId,
    });
    setState(next);
    persistSpaceState(next);
  }, [activeStayId, initialOrders, initialRsvps, initialSpaceSnapshot, initialState, stays]);

  const stayWorldNumber = connectedStay?.property.worldNumber;
  const activeNumber = dashboardWorldNumber(state, stayWorldNumber);
  const baseWorld = getWorld(activeNumber);
  const world =
    connectedStay && stayWorldNumber === activeNumber
      ? { ...baseWorld, property: connectedStay.property.name, country: connectedStay.property.country || baseWorld.country }
      : baseWorld;
  const guest = Boolean(connectedStay || (state.visited && state.code));
  const guestName = connectedStay?.guestName || account.fullName;
  const zodiac = zodiacFromDateOfBirth(account.dateOfBirth || state.dateOfBirth);
  const ritualActive = Boolean(guest || state.cardStatus === "received");
  const activeCircleEvent = flow === "circle" && circleDetail
    ? circleEvents.find((item) => item.id === circleDetail) || null
    : null;

  function updateState(next: SpaceState) {
    setState(next);
    persistSpaceState(next);
  }

  function chooseWorldFromExplore(n: number) {
    const next = { ...state, chosen: n, entryMode: "chosen" as const };
    updateState(next);
    void trackProductEvent({
      name: "world_chosen",
      worldNumber: n,
      metadata: {
        recommended_world: state.recommended || 0,
        chosen_world: n,
        source: "explore",
      },
    });
    void persistDiscoveryProfile(next);
    setExploreOpen(false);
    setModal(null);
  }

  function signOut() {
    void signOutToLogin();
  }

  function handleFlowProfileAction(action: SpaceProfileAction) {
    setFlow(null);
    setMenuOpen(false);
    if (action === "journey") {
      setModal("journey");
      return;
    }
    if (action === "explore") {
      setExploreOpen(true);
      return;
    }
    if (action === "events") {
      setModal("events");
      return;
    }
    setModal(action);
  }

  const flowHeaderProps = {
    account,
    menuOpen,
    uiVersion,
    onUiVersionChange: onUiVersionChange || (() => {}),
    onToggleMenu: () => setMenuOpen((value) => !value),
    onCloseMenu: () => setMenuOpen(false),
    onProfileAction: handleFlowProfileAction,
    onSignOut: signOut,
  } as const;

  if (flow === "order") {
    return (
      <OrderCardFlow
        world={world}
        guestName={guestName}
        activeStayId={connectedStay?.id}
        state={state}
        onSave={updateState}
        onClose={() => setFlow(null)}
        {...flowHeaderProps}
      />
    );
  }

  if (flow === "oil") {
    return (
      <PerfumeOilFlow
        world={world}
        state={state}
        onClose={() => setFlow(null)}
        {...flowHeaderProps}
      />
    );
  }

  if (flow === "ritual") {
    return (
      <InvitationRitualFlow
        state={state}
        active={ritualActive}
        onSave={updateState}
        onClose={() => setFlow(null)}
        {...flowHeaderProps}
      />
    );
  }

  if (exploreOpen) {
    return (
      <StatesExplorePage
        account={account}
        uiVersion={uiVersion}
        onUiVersionChange={onUiVersionChange || (() => {})}
        chosen={state.chosen}
        visited={state.visited}
        recommended={state.recommended}
        onClose={() => setExploreOpen(false)}
        onChooseWorld={chooseWorldFromExplore}
        onSignOut={signOut}
        onProfileAction={(action) => {
          setExploreOpen(false);
          if (action === "journey") {
            setModal("journey");
            return;
          }
          if (action === "explore") return;
          if (action === "events") {
            setModal("events");
            return;
          }
          setModal(action);
        }}
      />
    );
  }

  function handleJourneyProfileAction(action: SpaceProfileAction) {
    if (action === "journey") return;
    if (action === "explore") {
      setExploreOpen(true);
      return;
    }
    setModal(action);
  }

  if (modal === "journey") {
    return (
      <MyJourneyPage
        account={account}
        onClose={() => setModal(null)}
        onProfileAction={handleJourneyProfileAction}
        onSignOut={signOut}
      />
    );
  }

  return (
    <main className="space-entry">
      <ProductEvent name="space_opened" stayId={connectedStay?.id} dedupeKey={connectedStay?.id || "space"} />
      <GradientDefs />
      <DashboardHeader
        account={account}
        guest={guest}
        menuOpen={menuOpen}
        uiVersion={uiVersion}
        onUiVersionChange={onUiVersionChange}
        onToggleMenu={() => setMenuOpen((value) => !value)}
        onOpenModal={(next) => {
          setModal(next);
          setMenuOpen(false);
        }}
        onExplore={() => {
          setMenuOpen(false);
          setExploreOpen(true);
        }}
        onSignOut={signOut}
      />

      <div className="space-stage">
        {activeCircleEvent ? (
          <CircleDetailView
            world={world}
            event={activeCircleEvent}
            state={state}
            activeStayId={connectedStay?.id}
            onSave={updateState}
            onBack={() => { setFlow(null); setCircleDetail(null); }}
          />
        ) : (
          <section className="space-view" aria-label="My Space">
            <div className="calm">
              <div className="calm-head reveal in">
                {account.avatarUrl ? (
                  <img
                    className="calm-photo"
                    src={account.avatarUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <svg className="emblem" viewBox="0 0 140 140" aria-hidden="true">
                    <circle className="em-c" cx="70" cy="70" r="66" pathLength="1" />
                    <path className="em-t" d="M70 36 L99 90 L41 90 Z" pathLength="1" />
                  </svg>
                )}
                {guest && <p className="calm-status">Guest access · {world.property}</p>}
                <h1 className="calm-name">{account.fullName}</h1>
                {zodiac && (
                  <p className="calm-zodiac">
                    <span>Zodiac</span>
                    <span className="sep">·</span>
                    <em className="cu">{zodiac}</em>
                  </p>
                )}
                <Link className="calm-world" href="/discover?mode=dash" aria-label="Open your hospitality world">
                  <span className="calm-state"><span>State</span><span className="sep">·</span><em className="cu">{world.state}</em></span>
                </Link>
              </div>

              <div className="secs">
                <WorldSection world={world} guest={guest} />
                <ScentSection world={world} guest={guest} guestName={guestName} state={state} onOrder={() => setFlow("order")} canOrder={Boolean(connectedStay)} />
                {/* My Intention is temporarily hidden from My Space. */}
                <RitualSection
                  active={ritualActive}
                  onRitual={() => { void trackProductEvent({ name: "ritual_opened", stayId: connectedStay?.id, worldNumber: world.n }); setFlow("ritual"); }}
                  onOil={() => setFlow("oil")}
                />
                <CommunitySection
                  world={world}
                  guest={guest}
                  state={state}
                  circleEvents={circleEvents}
                  onOpen={(eventId) => {
                    void trackProductEvent({ name: "property_circle_opened", stayId: connectedStay?.id, worldNumber: world.n });
                    setCircleDetail(eventId || null);
                    setFlow("circle");
                  }}
                />
                {connectedStay && <GuestFeedbackCard stayId={connectedStay.id} propertyName={world.property} checkOut={connectedStay.checkOut} />}
              </div>

              <button className="wide-world reveal in" type="button" aria-label={`Open ${world.property}`} onClick={() => window.location.assign("/discover?mode=dash")}>
                <PropertyImage world={world} wide />
              </button>

              <div className="sp-note reveal in">
                <p className="hw5-note">Your card introduces you to the scent. A stay lets you experience the place, its rituals and its way of hospitality.</p>
              </div>

              {/* The legacy access-code block stays intentionally hidden. Guest access is handled by secure activation links. */}

              <div className="calm-explore reveal in">
                <p className="c-eye">Hospitality Worlds</p>
                <div className="sec-act">
                  <button className="tlink" type="button" onClick={() => setExploreOpen(true)}>
                    Explore all States
                  </button>
                </div>
              </div>

              <p className="links small demo-ctl">
                <button className="tlink" type="button" onClick={signOut}>Sign out</button>
              </p>
            </div>
          </section>
        )}
      </div>

      <ProfileModal modal={modal} account={account} stays={stays} state={state} world={world} circleEvents={circleEvents} onAccountChange={setAccount} onClose={() => setModal(null)} onDelete={() => { setModal(null); setFlow("delete"); }} />
      {(flow === "action" || flow === "delete") && (
        <FlowModal
          flow={flow}
          state={state}
          onClose={() => setFlow(null)}
          onSave={updateState}
        />
      )}
    </main>
  );
}

function DashboardHeader({ account, guest, menuOpen, uiVersion, onUiVersionChange, onToggleMenu, onOpenModal, onExplore, onSignOut }: {
  account: AccountSummary;
  guest: boolean;
  menuOpen: boolean;
  uiVersion: SpaceUiVersion;
  onUiVersionChange?: (version: SpaceUiVersion) => void;
  onToggleMenu: () => void;
  onOpenModal: (modal: Exclude<ProfileMenu, null>) => void;
  onExplore: () => void;
  onSignOut: () => void;
}) {
  const initial = account.fullName.trim().charAt(0).toUpperCase() || "G";
  const [bellOpen, setBellOpen] = useState(false);
  const { items, hasUnread, answer } = useSpaceNotifications();

  useEffect(() => {
    if (!bellOpen) return;
    function onDocClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(".space-bell-wrap")) setBellOpen(false);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [bellOpen]);

  useEffect(() => {
    if (menuOpen) setBellOpen(false);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(".pmenu-wrap")) onToggleMenu();
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [menuOpen, onToggleMenu]);

  function openModal(modal: Exclude<ProfileMenu, null>) {
    setBellOpen(false);
    onOpenModal(modal);
  }

  return (
    <header className="top dash-top">
      <span aria-hidden="true" />
      <div className="dash-brand"><BrandMark className="dash-logo" /><span className="dash-title">My Space</span></div>
      <div className="dash-controls">
        {/* Same cluster as My Journey: light mode → bell (+dot) → profile */}
        <ThemeToggle />
        <div className="space-bell-wrap">
          <button
            type="button"
            className="space-bell"
            aria-label="Notifications"
            aria-haspopup="true"
            aria-expanded={bellOpen}
            onClick={(event) => {
              event.stopPropagation();
              if (menuOpen) onToggleMenu();
              setBellOpen((value) => !value);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <path d="M6 17V11a6 6 0 0 1 12 0v6M4 17h16M10 20h4" />
            </svg>
            {hasUnread ? <span className="space-bell-badge" aria-hidden="true" /> : null}
          </button>
          <SpaceNotificationsDropdown
            open={bellOpen}
            items={items}
            onAnswer={answer}
            onOpenReminders={() => openModal("reminders")}
          />
        </div>
        <div className="pmenu-wrap">
          <button
            className="profile"
            type="button"
            aria-label="Account menu"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            onClick={() => {
              setBellOpen(false);
              onToggleMenu();
            }}
          >
            {account.avatarUrl
              ? <img src={account.avatarUrl} alt="" referrerPolicy="no-referrer" />
              : initial}
          </button>
          {menuOpen && (
            <div className="pmenu" role="menu">
              <div className="pm-head"><p className="pm-name">{account.fullName}</p><p className="pm-mail">{account.email}</p></div>
              <button className="pm-item" role="menuitem" onClick={() => openModal("account")}>My account</button>
              <button className="pm-item" role="menuitem" onClick={() => openModal("journey")}>My journey</button>
              <button className="pm-item" role="menuitem" onClick={() => openModal("orders")}>My orders</button>
              <button className="pm-item" role="menuitem" onClick={() => openModal("stays")}>My stays</button>
              {guest && <button className="pm-item" role="menuitem" onClick={() => openModal("events")}>My events</button>}
              <button className="pm-item" role="menuitem" onClick={() => openModal("reminders")}>Reminders</button>
              <button
                className="pm-item"
                role="menuitem"
                type="button"
                onClick={() => {
                  setBellOpen(false);
                  onExplore();
                }}
              >
                Explore all States
              </button>
              <span className="pm-rule" />
              <button className="pm-item small" role="menuitem" onClick={() => openModal("legal")}>Terms of Use · Privacy Policy</button>
              <button className="pm-item small" role="menuitem" onClick={() => openModal("delete")}>Delete account</button>
              <button className="pm-item small" role="menuitem" type="button" onClick={onSignOut}>Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function WorldSection({ world, guest }: { world: HospitalityWorld; guest: boolean }) {
  const detail = worldDetails[world.n] || worldDetails[9];
  return (
    <article className="sec reveal in" id="sec-world">
      <Link className="hw-card hw-in-box" href="/discover?mode=dash" aria-label={`Open ${world.property}`}>
        <span className="hw-eye">{guest ? "Your stay" : "Your chosen world"}</span>
        <span className="hw-name">{world.property}</span>
        <span className="hw-country">{world.country}</span>
      </Link>
      <span className="sec-rule" />
      <p className="hw-h">Experience your State here.</p>
      <ul className="hw-list">{detail.experiences.map((experience) => <li key={experience}>{experience}</li>)}</ul>
      <p className="hw-l">Scent introduction</p>
      <p className="hw-scent">{detail.scent}</p>
    </article>
  );
}

function ScentSection({ world, guest, guestName, state, onOrder, canOrder }: {
  world: HospitalityWorld;
  guest: boolean;
  guestName: string;
  state: SpaceState;
  onOrder: () => void;
  canOrder: boolean;
}) {
  const status = state.cardStatus || (guest ? "received" : "none");
  return (
    <article className="sec reveal in" id="sec-scent">
      <div className="scent-in">
        <p className="c-eye">Scent Invitation</p>
        <p className="sc-title">Your scented <em className="cu">card</em>.</p>
        <div className="order-card dash-card" style={{ "--h": (world.n * 37) % 360 } as React.CSSProperties}>
          <span className="d-card-t">{world.property}</span>
          <span className="d-card-s">{world.state}</span>
          <span className="oc-name">For {guestName}</span>
        </div>
        {guest && !state.order ? <p className="c-s">Received during your stay</p> : status === "none" ? <><p className="sec-text">A personalized card that introduces the aroma of this hospitality world.</p><p className="c-s muted">Not ordered</p></> : <OrderTracker status={status} />}
        <div className="sec-act">
          {!state.order && !guest && canOrder ? (
            <button className="tlink" type="button" onClick={onOrder}>Order my card</button>
          ) : !state.order && !guest && !canOrder ? (
            <span className="c-s muted">Activate a stay to request a card.</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function OrderTracker({ status }: { status: CardStatus | "none" }) {
  const steps: CardStatus[] = ["preparing", "sent", "delivered"];
  const activeIndex = status === "received" ? 3 : steps.indexOf(status as CardStatus);
  return <ol className="track">{steps.map((step, index) => <li className={index <= activeIndex ? "done" : ""} key={step}>{statusLabel(step)}</li>)}</ol>;
}

function IntentionSection({ state, world }: { state: SpaceState; world: HospitalityWorld }) {
  return (
    <article className="sec reveal in" id="sec-intention">
      <p className="c-eye">My Intention</p>
      <div className="icard still" style={{ "--h": (world.n * 37) % 360 } as React.CSSProperties}>
        <div className="ic-in">
          {state.intention ? <p className="ic-intent">{state.intention}</p> : <p className="ic-empty">Your intention will appear here.</p>}
          {state.becoming && <><p className="ic-label">I am becoming</p><p className="ic-becoming">{state.becoming}</p></>}
        </div>
        <span className="pimg-cap">{world.property} · {world.country}</span>
      </div>
      <div className={state.intention ? "ic-acts" : "sec-act"}>
        <Link className={state.intention ? "mini" : "tlink"} href="/discover?mode=dash">{state.intention ? "Edit intention" : "Add your intention"}</Link>
        {state.intention && <Link className="mini" href="/discover?mode=dash">{state.becoming ? "Edit I am becoming" : "Add I am becoming"}</Link>}
      </div>
      {state.intention && !state.becoming && <p className="sec-q">Who do you need to become to welcome this into your life and sustain it?</p>}
    </article>
  );
}

function RitualSection({ active, onRitual, onOil }: { active: boolean; onRitual: () => void; onOil: () => void }) {
  return (
    <article className="sec reveal in" id="sec-ritual">
      <p className="c-eye">My Ritual</p>
      {active ? <><p className="c-h">Pause · Scent · Reflect · Act</p><p className="c-s">Active</p></> : <><p className="sec-text">Your invitation ritual begins when your card arrives.</p><p className="c-s muted">Preview</p></>}
      <div className="sec-act"><button className="tlink" type="button" onClick={onRitual}>{active ? "Open my invitation ritual" : "Read the steps"}</button></div>
      <div className="oil-block">
        <p className="ob-h sc-title">Your State, <em className="cu">worn</em>.</p>
        <p className="sec-text">A perfume oil to wear alone or layer with your favourite fragrance.</p>
        <div className="ob-acts"><button className="tlink" type="button" onClick={onOil}>Open my perfume oil ritual</button></div>
      </div>
    </article>
  );
}

function CommunitySection({
  world,
  guest,
  state,
  circleEvents,
  onOpen,
}: {
  world: HospitalityWorld;
  guest: boolean;
  state: SpaceState;
  circleEvents: CommunityCircleEvent[];
  onOpen: (eventId?: string) => void;
}) {
  const ordered = (["event", "invite", "news"] as const)
    .map((category) => circleEvents.find((event) => event.category === category))
    .filter((event): event is CommunityCircleEvent => Boolean(event));

  return (
    <article className="sec reveal in" id="sec-community">
      <p className="c-eye">My Community</p>
      <p className="hw-mantra box-mantra">{world.mantra}</p>
      <p className="hw5-desc box-desc">{world.desc}</p>
      <div className="sec-act"><Link className="tlink" href="/discover?mode=dash">{guest ? "Plan your next stay" : "Plan your stay"}</Link></div>
      <div className="cmap"><CommunityGlobe /></div>
      <p className="c-eye small from-stay">Property Circle · {world.property}</p>
      {guest ? (
        ordered.length ? ordered.map((event) => (
          <button className="w-row" type="button" key={event.id} onClick={() => onOpen(event.id)}>
            <span className="w-k">
              {CATEGORY_LABELS[event.category]}
              {(state.rsvps?.[event.id] || state.rsvps?.[event.category]) ? " · Saved" : ""}
            </span>
            <span className="w-t">{event.title}</span>
            <span className="w-l">{event.timing}</span>
          </button>
        )) : (
          <>
            <p className="pc-lead">Nothing published yet.</p>
            <p className="sec-text pc-text">When {world.property} shares an evening, invitation, or note, it will appear here.</p>
          </>
        )
      ) : (
        <>
          <p className="pc-lead">Reserved for hotel guests</p>
          <p className="sec-text pc-text">Private evenings, guest invitations and news from {world.property} open after your stay.</p>
        </>
      )}
    </article>
  );
}

function PropertyImage({ world, wide = false }: { world: HospitalityWorld; wide?: boolean }) {
  return (
    <div className={`pimg${wide ? " wide" : ""}`} style={{ "--h": (world.n * 37) % 360 } as React.CSSProperties} role="img" aria-label={`${world.property} — image placeholder`}>
      <svg viewBox="0 0 400 240" aria-hidden="true">
        <path d="M40 200 L360 200" /><path d="M150 200 L150 120 A50 50 0 0 1 250 120 L250 200" /><path d="M175 200 L175 132 A25 25 0 0 1 225 132 L225 200" opacity=".6" /><circle cx="300" cy="70" r="14" opacity=".7" />
      </svg>
      <span className="pimg-cap">{world.property} · {world.country}</span>
    </div>
  );
}

function CommunityGlobe() {
  const dots = [[160,170,3.2],[240,120,3],[350,145,3.5],[440,180,3],[190,250,2.8],[310,275,4],[420,260,3.2],[150,370,3],[250,390,3.5],[390,380,4],[470,330,2.8],[210,470,3.2],[330,460,3.5],[430,440,3.2],[285,325,5],[365,220,3],[115,310,2.8],[500,290,3.2],[375,500,3],[490,430,3.5],[275,180,3],[455,235,3.2]];
  return (
    <svg className="community-globe" viewBox="0 0 620 620" aria-hidden="true">
      <g className="ggrid"><circle className="gouter" cx="310" cy="310" r="260" /><ellipse cx="310" cy="310" rx="260" ry="60" /><ellipse cx="310" cy="310" rx="260" ry="130" /><ellipse cx="310" cy="310" rx="260" ry="200" /><ellipse cx="310" cy="310" rx="60" ry="260" /><ellipse cx="310" cy="310" rx="130" ry="260" /><ellipse cx="310" cy="310" rx="200" ry="260" /><line x1="310" y1="50" x2="310" y2="570" /><line x1="50" y1="310" x2="570" y2="310" /></g>
      {dots.map(([cx, cy, radius], index) => <circle key={index} className="gdot" cx={cx} cy={cy} r={radius} style={{ "--tw": `${3.4 + (index % 5) * .45}s` } as React.CSSProperties} />)}
    </svg>
  );
}

function ProfileModal({
  modal,
  account,
  stays,
  state,
  world,
  circleEvents,
  onAccountChange,
  onClose,
  onDelete,
}: {
  modal: Exclude<ProfileMenu, "journey">;
  account: AccountSummary;
  stays: ConnectedStay[];
  state: SpaceState;
  world: HospitalityWorld;
  circleEvents: CommunityCircleEvent[];
  onAccountChange: (account: AccountSummary) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  if (!modal) return null;
  const title = { account: "My account", orders: "My orders", stays: "My stays", events: "My events", reminders: "Reminders", legal: "Terms & Privacy", delete: "Delete account" }[modal];
  const savedEvents = circleEvents.filter((event) => state.rsvps?.[event.id] || state.rsvps?.[event.category]);
  return (
    <div className="jmodal open" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="jm-in glass" role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="jm-title">{title}</h2>
        <div className="jm-text">
          {modal === "account" && <AccountSettings account={account} onAccountChange={onAccountChange} />}
          {modal === "orders" && <p>{state.order ? `${state.order.property} · ${state.order.state}` : "No orders yet."}<br />Scented card status: {statusLabel(state.cardStatus || "none")}.</p>}
          {modal === "stays" && (stays.length ? stays.map((stay) => <p key={stay.id}><strong>{stay.property.name}</strong><br />{stay.checkIn || "Date pending"}{stay.checkOut ? ` — ${stay.checkOut}` : ""}</p>) : <p>{state.code ? `${world.property} is connected.` : "No activated stays yet."}</p>)}
          {modal === "events" && (
            savedEvents.length
              ? savedEvents.map((event) => (
                <p key={event.id}>
                  <strong>{event.title}</strong>
                  <br />
                  {CATEGORY_LABELS[event.category]} · {event.timing}
                </p>
              ))
              : <p>No saved Property Circle items yet.</p>
          )}
          {modal === "reminders" && <p>{state.reminder?.action ? `${state.reminder.action} · ${state.reminder.frequency}` : "No reminder set."}</p>}
          {modal === "legal" && <p>Jardin du Désert uses the information needed to provide your account, activated stays, and private Space experience.</p>}
          {modal === "delete" && <><p>Delete your account and private Space data?</p><button className="tlink danger" type="button" onClick={onDelete}>Continue</button></>}
        </div>
        <p className="links small"><button className="tlink" type="button" onClick={onClose}>Close</button></p>
      </section>
    </div>
  );
}

function CircleDetailView({
  world,
  event,
  state,
  activeStayId,
  onSave,
  onBack,
}: {
  world: HospitalityWorld;
  event: CommunityCircleEvent;
  state: SpaceState;
  activeStayId?: string;
  onSave: (next: SpaceState) => void;
  onBack: () => void;
}) {
  const [rsvpError, setRsvpError] = useState("");
  const [rsvping, setRsvping] = useState(false);
  const saved = Boolean(state.rsvps?.[event.id] || state.rsvps?.[event.category]);
  const rsvpCategory = event.category === "news" ? null : event.category;

  useEffect(() => {
    if (event.category !== "news" || !activeStayId) return;
    void fetch("/api/community/view", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventId: event.id, stayId: activeStayId }),
    }).catch(() => {
      // Fire-and-forget: view counting should not interrupt reading news.
    });
  }, [event.category, event.id, activeStayId]);

  async function rsvp() {
    if (!rsvpCategory) return;
    if (!activeStayId) {
      setRsvpError("Activate a stay before responding.");
      return;
    }
    if (saved) return;
    setRsvping(true);
    setRsvpError("");
    const response = await fetch("/api/community/rsvp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventId: event.id, stayId: activeStayId }),
    });
    const result = await response.json().catch(() => ({}));
    setRsvping(false);
    if (!response.ok) {
      setRsvpError(result.error || "Unable to save your response.");
      return;
    }
    onSave({
      ...state,
      rsvps: {
        ...(state.rsvps || {}),
        [event.id]: true,
        [event.category]: true,
      },
    });
  }

  return (
    <section className="space-view circle-detail" aria-label={`${CATEGORY_LABELS[event.category]} detail`}>
      <p className="eyebrow">{CATEGORY_LABELS[event.category]} · {world.property}</p>
      <h1 className="title">{event.title}</h1>
      <p className="country">{event.timing}</p>
      {event.thumbnailUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="circle-thumb" src={event.thumbnailUrl} alt="" />
      )}
      <p className="body dob-intro">{event.body}</p>
      {rsvpCategory && (
        saved ? (
          <>
            <p className="confirm-line">{CATEGORY_DONE[rsvpCategory]}</p>
            <p className="ret-note">Saved in My events.</p>
          </>
        ) : (
          <div className="stay-actions">
            <button className="tlink" type="button" disabled={rsvping} onClick={() => void rsvp()}>
              {rsvping ? "Saving…" : CATEGORY_ACTIONS[rsvpCategory]}
            </button>
          </div>
        )
      )}
      {rsvpError && <p className="feedback-error" role="alert">{rsvpError}</p>}
      <p className="links small">
        <button className="tlink" type="button" onClick={onBack}>Back</button>
      </p>
    </section>
  );
}

function FlowModal({
  flow,
  state,
  onClose,
  onSave,
}: {
  flow: Exclude<Flow, "circle" | "order" | "oil" | "ritual" | null>;
  state: SpaceState;
  onClose: () => void;
  onSave: (next: SpaceState) => void;
}) {
  const [action, setAction] = useState(state.reminder?.action || "");
  const [frequency, setFrequency] = useState<ProfileReminderFrequency>(
    asProfileReminderFrequency(state.reminder?.frequency),
  );

  return (
    <div className="jmodal open" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="jm-in glass flow-modal" role="dialog" aria-modal="true" aria-label="Space flow">
        {flow === "action" && <><p className="g-label">Reminder</p><h2 className="jm-title">Choose one action.</h2><div className="field"><input value={action} onChange={(event) => setAction(event.target.value)} placeholder="One action that supports your intention" /></div><div className="seg"><button className={frequency === "off" ? "sel" : ""} onClick={() => setFrequency("off")}>Off</button><button className={frequency === "once" ? "sel" : ""} onClick={() => setFrequency("once")}>Once</button><button className={frequency === "daily" ? "sel" : ""} onClick={() => setFrequency("daily")}>Daily</button></div><button className="btn primary" onClick={() => { onSave({ ...state, reminder: { action: action || "One quiet action today", frequency } }); onClose(); }}>Save</button></>}
        {flow === "delete" && <DeleteAccountDialog />}
        <p className="links small"><button className="tlink" type="button" onClick={onClose}>Close</button></p>
      </section>
    </div>
  );
}

function statusLabel(status: NonNullable<SpaceState["cardStatus"]> | "none") {
  return ({ none: "No card ordered", preparing: "Preparing", sent: "Sent", delivered: "Delivered", received: "Received" } as const)[status];
}

function orderStatusForSpace(status: CardOrder["status"]): NonNullable<SpaceState["cardStatus"]> {
  if (status === "requested") return "preparing";
  if (status === "cancelled") return "none";
  return status;
}
