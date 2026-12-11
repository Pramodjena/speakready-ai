import React, { useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Mic, MicOff, Volume2, LayoutDashboard, BookOpen, BarChart3, ArrowRight, CheckCircle2, Clock, Play, RotateCcw, Home, Sparkles } from 'lucide-react';
import questionSets from './data/question-sets.json';
import './style.css';

// Frontend-only demo: all attempts live in React memory and disappear on refresh.
const sets = questionSets.map((set) => ({ ...set, questionCount: set.questions.length }));

function evaluateLocally(answer, prompt) {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  const lower = answer.toLowerCase();
  const sentences = answer.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const unique = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z']/g, ''))).size;
  const fillers = (lower.match(/\b(um|uh|like|you know|actually)\b/g) || []).length;
  const connectors = (lower.match(/\b(because|therefore|however|also|first|finally|for example|so)\b/g) || []).length;
  const lengthScore = Math.min(20, Math.round(words.length / 3));
  const vocabulary = Math.min(20, Math.round((unique / Math.max(words.length, 1)) * 25));
  const structure = Math.min(20, 7 + sentences.length * 3 + Math.min(connectors, 3));
  const relevance = Math.min(20, 8 + (prompt.toLowerCase().split(/\W+/).filter((w) => w.length > 4 && lower.includes(w)).length * 3));
  const clarity = Math.max(5, Math.min(20, 18 - fillers * 2 + (words.length >= 35 ? 2 : 0)));
  const criteria = { fluency: lengthScore, vocabulary, structure, relevance, clarity };
  const score = Math.round(Object.values(criteria).reduce((a, b) => a + b, 0));
  const strengths = [];
  const improvements = [];
  if (words.length >= 35) strengths.push('You provided enough detail to develop your response.');
  else improvements.push('Expand your response with one or two specific examples.');
  if (connectors > 0) strengths.push('You used connecting words to link your ideas.');
  else improvements.push('Use connectors such as “because”, “for example”, and “therefore” to improve flow.');
  if (fillers <= 1) strengths.push('Your response contains few common filler words.');
  else improvements.push('Reduce filler words and use short pauses instead.');
  if (sentences.length >= 2) strengths.push('You expressed more than one complete idea.');
  else improvements.push('Organise your answer into an opening, supporting point, and conclusion.');
  const overall = score >= 80 ? 'Strong practice response. Keep refining precision and delivery.' : score >= 60 ? 'Good start. Add clearer structure and more specific supporting details.' : 'Your response needs more development. Try a clear structure and speak in complete sentences.';
  const corrected = answer.trim() + (/[.!?]$/.test(answer.trim()) ? '' : '.');
  return {
    score: Math.max(0, Math.min(100, score)), criteria, strengths, improvements,
    overall_feedback: overall,
    corrected_version: corrected,
    evaluation_note: 'This is an automated practice estimate based on text signals, not a real AI or certified pronunciation assessment.'
  };
}

function App() {
  const [view, setView] = useState('home');
  const [active, setActive] = useState(null);
  const [qIndex, setQIndex] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const recognitionRef = useRef(null);
  const current = active?.questions?.[qIndex];
  const categories = ['All', ...new Set(sets.map((s) => s.company_focus).filter(Boolean))];
  const filteredSets = filter === 'All' ? sets : sets.filter((s) => s.company_focus === filter);
  const average = attempts.length ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length) : 0;
  const completedSets = useMemo(() => new Set(attempts.filter((a) => a.completedSet).map((a) => a.setId)).size, [attempts]);

  function speak(text) {
    if (!('speechSynthesis' in window)) { setError('Text-to-speech is not supported in this browser.'); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US'; utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }

  function startMic() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setError('Speech recognition is not supported in this browser. Try Chrome or type your answer.'); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US'; recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript + (event.results[i].isFinal ? ' ' : '');
      setTranscript(text.trim());
    };
    recognition.onerror = () => { setListening(false); setError('Microphone recognition stopped. Check browser microphone permission.'); };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); setError(''); } catch { setError('Could not start the microphone. Please try again.'); }
  }

  function stopMic() { recognitionRef.current?.stop(); setListening(false); }
  function begin(set) { stopMic(); setActive(set); setQIndex(0); setTranscript(''); setResult(null); setView('practice'); setError(''); }
  function submitAnswer() {
    if (!current || transcript.trim().length < 8) return;
    const evaluation = evaluateLocally(transcript, current.prompt);
    const attempt = { id: `${Date.now()}-${current.id}`, setId: active.id, setTitle: active.title, questionId: current.id, question: current.prompt, answer: transcript.trim(), score: evaluation.score, criteria: evaluation.criteria, createdAt: new Date().toISOString(), completedSet: false };
    setAttempts((previous) => [...previous, attempt]);
    setResult(evaluation);
  }
  function nextQuestion() {
    if (qIndex < active.questions.length - 1) { setQIndex((n) => n + 1); setTranscript(''); setResult(null); }
    else { setAttempts((previous) => previous.map((a) => a.setId === active.id ? { ...a, completedSet: true } : a)); setActive(null); setView('home'); setTranscript(''); setResult(null); }
  }
  function resetSession() { stopMic(); setAttempts([]); setActive(null); setResult(null); setTranscript(''); setView('home'); }

  return <div className="app">
    <header><div className="brand"><div className="brand-icon">S</div><span>SpeakReady <b>AI</b></span></div>
      <nav><button onClick={() => setView('home')}><LayoutDashboard size={17}/> Practice</button><button onClick={() => setView('progress')}><BarChart3 size={17}/> Progress</button></nav>
      <div className="account"><span className="memory-pill"><i/> Session memory</span></div>
    </header>
    <main>
      {error && <div className="alert" role="alert" onClick={() => setError('')}>{error}<b>×</b></div>}
      {view === 'home' && <>
        <section className="hero"><div><div className="eyebrow">YOUR MNC COMMUNICATION COACH</div><h1>Speak with clarity.<br/><span>Show your potential.</span></h1><p>Build confidence for spoken-English and workplace communication assessments with structured practice, voice interaction, and instant simulated feedback.</p><div className="hero-actions"><button className="primary" onClick={() => document.getElementById('sets').scrollIntoView({ behavior: 'smooth' })}>Explore practice sets <ArrowRight size={18}/></button><span className="trust">21 sets · 105 prompts · Browser-based practice</span></div></div><div className="hero-card"><div className="wave">{Array.from({length:13},(_,i)=><i key={i}/>)}</div><div className="hero-mic"><Mic size={30}/></div><b>Practice at your pace</b><small>Listen · Speak · Review · Improve</small></div></section>
        <section className="stats"><div><BookOpen/><b>{sets.length}</b><small>Practice sets</small></div><div><Mic/><b>{sets.reduce((sum, set) => sum + set.questions.length, 0)}</b><small>Speaking prompts</small></div><div><BarChart3/><b>{attempts.length}</b><small>Answers evaluated</small></div><div><CheckCircle2/><b>{average}%</b><small>Average score</small></div></section>
        <section id="sets" className="sets-section"><div className="section-head"><div><div className="eyebrow">PRACTICE LIBRARY</div><h2>Choose your next set</h2><p>Original MNC-style simulations, grouped by communication skill.</p></div></div>
          <div className="filters">{categories.map((c) => <button key={c} className={filter === c ? 'filter active' : 'filter'} onClick={() => setFilter(c)}>{c}</button>)}</div>
          <div className="set-grid">{filteredSets.map((s) => <article className="set-card" key={s.id}><div className="set-top"><span className="set-num">{String(sets.indexOf(s)+1).padStart(2,'0')}</span><span className="tag">{s.level}</span></div><h3>{s.title}</h3><p>{s.category.replaceAll('-',' ')} · {s.company_focus} focus</p><div className="set-bottom"><span><Clock size={14}/> {s.questions.length} questions</span><button onClick={() => begin(s)} aria-label={'Start '+s.title}><Play size={16}/></button></div></article>)}</div>
        </section>
      </>}
      {view === 'practice' && active && current && <section className="practice"><button className="back" onClick={() => { stopMic(); setView('home'); }}>← Back to practice library</button><div className="practice-head"><div><div className="eyebrow">{active.company_focus} STYLE · {active.level.toUpperCase()}</div><h2>{active.title}</h2></div><span className="tag">Question {qIndex+1} of {active.questions.length}</span></div><div className="progress-line"><span style={{width:`${((qIndex+1)/active.questions.length)*100}%`}}/></div>
        <div className="question-card"><div className="question-label">YOUR EXAMINER ASKS</div><h2>{current.prompt}</h2><button className="listen" onClick={() => speak(current.prompt)}><Volume2 size={17}/> Listen to question</button><div className="answer-tools"><span>YOUR RESPONSE</span><span>Speak naturally or type below</span></div><textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} placeholder="Your spoken words will appear here. You can also type your answer..." rows="6"/><div className="record-row"><button className={listening ? 'record recording' : 'record'} onClick={listening ? stopMic : startMic}>{listening ? <MicOff size={17}/> : <Mic size={17}/>} {listening ? 'Stop recording' : 'Start speaking'}</button><span>{transcript.trim().split(/\s+/).filter(Boolean).length} words</span><button className="primary" disabled={transcript.trim().length < 8} onClick={submitAnswer}>Evaluate response <Sparkles size={16}/></button></div></div>
        {result && <div className="result-card"><div className="score"><b>{result.score}</b><small>/100</small></div><div><div className="eyebrow">SIMULATED ASSESSMENT FEEDBACK</div><h3>{result.overall_feedback}</h3></div><div className="criteria">{Object.entries(result.criteria).map(([k,v])=><div key={k}><span>{k.replaceAll('_',' ')}</span><b>{v}/20</b><div className="mini-track"><i style={{width:`${v*5}%`}}/></div></div>)}</div><div className="feedback-columns"><div><h4>What went well</h4>{result.strengths.map((x,i)=><p key={i}>✓ {x}</p>)}</div><div><h4>Improve next time</h4>{result.improvements.map((x,i)=><p key={i}>↗ {x}</p>)}</div></div><div className="correction"><b>Response transcript</b><p>{result.corrected_version}</p><small>{result.evaluation_note}</small></div></div>}
        <div className="practice-footer"><button className="secondary" disabled={qIndex===0} onClick={() => {setQIndex(qIndex-1);setTranscript('');setResult(null);}}>Previous</button><button className="primary" onClick={nextQuestion}>{qIndex===active.questions.length-1?'Finish set':'Next question'} <ArrowRight size={17}/></button></div>
      </section>}
      {view === 'progress' && <section className="progress-page"><div className="eyebrow">YOUR LEARNING JOURNEY</div><h2>Session progress</h2><p>These results are held only in this browser tab's memory.</p><div className="stats progress-stats"><div><BarChart3/><b>{attempts.length}</b><small>Answers evaluated</small></div><div><CheckCircle2/><b>{average}%</b><small>Average score</small></div><div><BookOpen/><b>{completedSets}</b><small>Sets completed</small></div><div><Sparkles/><b>{attempts.length ? Math.max(...attempts.map(a=>a.score)) : 0}</b><small>Best score</small></div></div><div className="history"><div className="history-head"><h3>Recent attempts</h3><button className="text-btn" onClick={resetSession}><RotateCcw size={14}/> Clear session</button></div>{attempts.length ? [...attempts].reverse().map((a)=><div className="history-row" key={a.id}><div><b>{a.setTitle}</b><small>{a.question}</small><small>{new Date(a.createdAt).toLocaleTimeString()}</small></div><strong>{a.score}/100</strong></div>) : <p>No attempts yet. Start a practice set to see your scores here.</p>}</div><p className="memory-note"><i/> In-memory only: refreshing or closing this page clears your assessment history.</p></section>}
    </main>
    <footer><span>SpeakReady AI</span><span>Independent practice tool · Not affiliated with any employer</span><span>Be clear. Be confident. Keep improving.</span></footer>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
