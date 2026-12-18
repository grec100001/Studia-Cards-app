import test from "node:test";
import assert from "node:assert/strict";
import { appendDictation, createDictationSession } from "../src/utils/voiceDictation.js";

function fixture() {
  const phases = [], transcripts = [], interim = [], messages = [];
  const timers = new Map();
  let counter = 0;
  const recognition = {
    start() { this.started = true; },
    stop() { this.stopped = true; },
    abort() { this.aborted = true; },
  };
  const session = createDictationSession(recognition, {
    onPhase: p => phases.push(p),
    onInterim: text => interim.push(text),
    onTranscript: text => transcripts.push(text),
    onFinished: text => messages.push(text),
  }, {
    setTimer: action => { timers.set(++counter, action); return counter; },
    clearTimer: id => timers.delete(id),
  });
  const timeout = () => { const action = [...timers.values()][0]; action(); };
  return { session, recognition, phases, transcripts, interim, messages, timers, timeout };
}

test("waits for real recognition start, accepts intermediate text, then appends final text once", () => {
  const f = fixture();
  f.session.start();
  assert.deepEqual(f.phases, ["starting"]);
  assert.equal(f.recognition.continuous, false);
  assert.equal(f.recognition.interimResults, true);
  assert.equal(f.recognition.lang, "pt-BR");
  f.recognition.onstart();
  assert.equal(f.phases.at(-1), "listening");
  f.recognition.onresult({ results: [{ 0: { transcript: "um dois" }, isFinal: false }] });
  assert.equal(f.interim.at(-1), "um dois");
  assert.deepEqual(f.transcripts, []);
  f.recognition.onresult({ results: [{ 0: { transcript: "um dois três" }, isFinal: true }] });
  assert.deepEqual(f.transcripts, ["um dois três"]);
  assert.deepEqual(f.messages, [""]);
  assert.equal(f.recognition.aborted, true);
  assert.equal(f.timers.size, 0);
});

test("stop waits briefly for a final result and releases an unresponsive session", () => {
  const f = fixture();
  f.session.start();
  f.recognition.onstart();
  f.session.stop();
  assert.equal(f.phases.at(-1), "finishing");
  assert.equal(f.recognition.stopped, true);
  f.timeout();
  assert.ok(f.messages[0].includes("não concluiu"));
  assert.equal(f.recognition.aborted, true);
  assert.equal(f.timers.size, 0);
});

test("a timeout before recognition starts reports the startup issue", () => {
  const f = fixture();
  f.session.start();
  f.timeout();
  assert.ok(f.messages[0].includes("não iniciou"));
  assert.equal(f.recognition.aborted, true);
});

test("permission errors immediately end the session with guidance", () => {
  const f = fixture();
  f.session.start();
  f.recognition.onerror({ error: "not-allowed" });
  assert.ok(f.messages[0].includes("bloqueado"));
  assert.equal(f.recognition.aborted, true);
  assert.equal(f.timers.size, 0);
});

test("normal end without a final result preserves recognized interim text for editing", () => {
  const f = fixture();
  f.session.start();
  f.recognition.onstart();
  f.recognition.onresult({ results: [{ 0: { transcript: "texto parcial" }, isFinal: false }] });
  f.recognition.onend();
  assert.deepEqual(f.transcripts, ["texto parcial"]);
  assert.ok(f.messages[0].includes("preliminar"));
});

test("disposing a card cancels recognition without changing its notes", () => {
  const f = fixture();
  f.session.start();
  f.session.dispose();
  assert.equal(f.recognition.aborted, true);
  assert.equal(f.recognition.onresult, null);
  assert.deepEqual(f.transcripts, []);
  assert.deepEqual(f.messages, []);
});

test("dictation preserves existing notes and spacing", () => {
  assert.equal(appendDictation("Minha anotação", "novo texto"), "Minha anotação novo texto");
  assert.equal(appendDictation("Minha anotação\n", "novo texto"), "Minha anotação\nnovo texto");
  assert.equal(appendDictation("", "novo texto"), "novo texto");
});
