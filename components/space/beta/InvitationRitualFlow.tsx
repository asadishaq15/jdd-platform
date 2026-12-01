"use client";

import { useState } from "react";
import type { AccountSummary } from "../../../lib/space-data";
import type { SpaceState } from "../../../lib/space-state";
import type { SpaceUiVersion } from "../../../lib/space-ui-version";
import SpaceBetaHeader, { type SpaceProfileAction } from "./SpaceBetaHeader";
import SpaceRemindersModal from "./SpaceRemindersModal";
import "./invitation-ritual-flow.css";

type Step = "intro" | "ritual";

export default function InvitationRitualFlow({
  state,
  active,
  onClose,
  onSave,
  account,
  menuOpen,
  uiVersion,
  onUiVersionChange,
  onToggleMenu,
  onCloseMenu,
  onProfileAction,
  onSignOut,
}: {
  state: SpaceState;
  active: boolean;
  onClose: () => void;
  onSave: (next: SpaceState) => void;
  account: AccountSummary;
  menuOpen: boolean;
  uiVersion: SpaceUiVersion;
  onUiVersionChange: (version: SpaceUiVersion) => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onProfileAction: (action: SpaceProfileAction) => void;
  onSignOut: () => void;
}) {
  const [step, setStep] = useState<Step>("intro");
  const [remindersOpen, setRemindersOpen] = useState(false);
  const savedAction = state.reminder?.action?.trim() || "";

  function goBack() {
    if (remindersOpen) {
      setRemindersOpen(false);
      return;
    }
    if (step === "ritual") {
      setStep("intro");
      return;
    }
    onClose();
  }

  return (
    <>
      <SpaceBetaHeader
        account={account}
        menuOpen={menuOpen}
        uiVersion={uiVersion}
        onUiVersionChange={onUiVersionChange}
        onToggleMenu={onToggleMenu}
        onCloseMenu={onCloseMenu}
        onProfileAction={onProfileAction}
        onSignOut={onSignOut}
        topStart={
          <button className="beta-hback" type="button" onClick={goBack}>
            Back
          </button>
        }
      />

      <div className="beta-ritual-overlay beta-ritual-flow">
        {step === "intro" && (
          <section className="beta-ritual-view intro" aria-label="Your Scent Invitation">
            <p className="eyebrow">Your Scent Invitation</p>
            <div className="oil-p1">
              <h1 className="title sc-title">
                A scent to remember your <em className="cu">State</em>.
              </h1>
              <p className="body dob-intro">
                Discover whether this fragrance feels aligned with you.
              </p>
              <span className="stay-rule" aria-hidden="true" />
              <p className="brand-note bn-lines">
                <span>Begin the ritual in a quiet place, alone. Inspired by the connection</span>
                <span>between scent and memory, it invites you to link the qualities</span>
                <span>and habits you have chosen with the fragrance.</span>
              </p>
              <p className="brand-note bn-lines">
                <span>Keep your card close – in a pocket, bag, or your car –</span>
                <span>letting its scent appear quietly through the day.</span>
              </p>
              <p className="line-s close-line">
                Return to it as a reminder of how you choose to live.
              </p>
            </div>
            <div className="stay-actions">
              <button className="tlink" type="button" onClick={() => setStep("ritual")}>
                Continue
              </button>
            </div>
            <p className="links small">
              <button className="tlink bottom-back" type="button" onClick={onClose}>Back</button>
            </p>
          </section>
        )}

        {step === "ritual" && (
          <section className="beta-ritual-view ritual-steps" aria-label="Your invitation ritual">
            <h1 className="title rit-top">
              Your invitation <em className="cu">ritual</em>.
            </h1>
            {!active ? (
              <p className="preview-note">
                Your invitation ritual begins when your card arrives. You can read the steps now.
              </p>
            ) : null}
            <ol className="rit ritv">
              <li>
                <span className="rit-n">01</span>
                <span className="rit-h">Pause.</span>
                <span className="rit-t">Read your intention.</span>
                {state.intention?.trim() ? (
                  <span className="rit-q">{state.intention.trim()}</span>
                ) : null}
              </li>
              <li>
                <span className="rit-n">02</span>
                <span className="rit-h">Reflect.</span>
                <span className="rit-t">Revisit your qualities and habits.</span>
                {state.becoming?.trim() ? (
                  <span className="rit-q">{state.becoming.trim()}</span>
                ) : null}
              </li>
              <li>
                <span className="rit-n">03</span>
                <span className="rit-h">Imagine.</span>
                <span className="rit-t">Feel as if they are already part of you.</span>
              </li>
              <li>
                <span className="rit-n">04</span>
                <span className="rit-h">Scent.</span>
                <span className="rit-t">Breathe in the scent of your card.</span>
              </li>
              <li>
                <span className="rit-n">05</span>
                <span className="rit-h">Act.</span>
                <span className="rit-t">Choose one action that supports your intention.</span>
                {savedAction ? <span className="rit-q">{savedAction}</span> : null}
                <span className="rit-link">
                  <button className="tlink" type="button" onClick={() => setRemindersOpen(true)}>
                    {savedAction ? "Add new action" : "Write my action"}
                  </button>
                </span>
              </li>
            </ol>
          </section>
        )}

        {remindersOpen ? (
          <SpaceRemindersModal
            state={state}
            onClose={() => setRemindersOpen(false)}
            onSave={onSave}
          />
        ) : null}
      </div>
    </>
  );
}
