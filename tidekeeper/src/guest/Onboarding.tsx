import { useState } from "react";
import { LEVELS, type Level } from "../lib/data.ts";
import { startStay, updateMyStay, type Stay } from "../lib/demo.ts";
import { Button, Photo, Wordmark } from "../components/ui.tsx";

/** First screen: the tide comes in over the marsh. Plays once; reduced motion shows it still. */
export function Arrival({ onBegin }: { onBegin: () => void }) {
  return (
    <main className="arrival">
      <div className="arrival-photo">
        <Photo name="marsh" eager className="arrival-img" />
        <span className="arrival-tideline" aria-hidden="true" />
      </div>
      <section className="arrival-panel">
        <div className="arrival-in arrival-in-1">
          <Wordmark program={false} />
        </div>
        <h1 className="arrival-title arrival-in arrival-in-2">Leave the coast a little stronger than you found it.</h1>
        <p className="lead arrival-in arrival-in-3">
          Everything you choose to do here adds to a real oyster reef in Calibogue Sound. It takes a minute a day, if you want it to.
        </p>
        <div className="arrival-actions arrival-in arrival-in-4">
          <Button
            wide
            onClick={() => {
              startStay();
              onBegin();
            }}
          >
            Begin
          </Button>
          <p className="fine">No account, no password. Just this stay.</p>
        </div>
      </section>
    </main>
  );
}

export function ShellStep({ stay, onNext }: { stay: Stay; onNext: () => void }) {
  return (
    <main className="step">
      <Photo name="shells" className="step-photo" eager />
      <section className="step-body">
        <p className="eyebrow">1 of 2 · Your shell</p>
        <h1 className="shell-number">
          <span className="shell-no">No.</span> {String(stay.shell).padStart(4, "0")}
        </h1>
        <p className="lead">
          A real oyster shell, saved from our kitchen, is waiting for you at the front desk with this number on it.
        </p>
        <p>Each thing you do this stay places a mark for it on the reef. When you leave, the shell goes into the water with the rest.</p>
      </section>
      <footer className="step-foot">
        <Button wide onClick={onNext}>
          Next
        </Button>
      </footer>
    </main>
  );
}

export function LevelStep({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  const [level, setLevel] = useState<Level>(stay.level);
  return (
    <main className="step">
      <section className="step-body step-body-top">
        <p className="eyebrow">2 of 2 · Your pace</p>
        <h1 className="step-title">How involved would you like to be?</h1>
        <fieldset className="choices">
          <legend className="sr-only">How involved would you like to be?</legend>
          {LEVELS.map((l) => (
            <label key={l.id} className={`choice${level === l.id ? " is-on" : ""}`}>
              <input type="radio" name="level" value={l.id} checked={level === l.id} onChange={() => setLevel(l.id)} />
              <span className="choice-dot" aria-hidden="true" />
              <span className="choice-text">
                <span className="choice-title">{l.title}</span>
                <span className="choice-line">{l.line}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <p className="fine">You can change this any time under My stay.</p>
      </section>
      <footer className="step-foot">
        <Button
          wide
          onClick={() => {
            updateMyStay({ level });
            onDone();
          }}
        >
          Start my stay
        </Button>
      </footer>
    </main>
  );
}
