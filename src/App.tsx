import React, { useState, useRef } from 'react';
import { BookOpen, Send, Loader2, CheckCircle2, AlertCircle, RefreshCcw, ChevronRight, Sparkles, Zap, BrainCircuit, Paperclip, FileText, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { summarizeAndQuiz, SummaryResult } from './services/geminiService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { motion, AnimatePresence } from 'motion/react';
import * as mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const extractTextFromPDF = async (arrayBuffer: ArrayBuffer): Promise<string> => {
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n';
    }
    return fullText;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setFileName(file.name);

    try {
      let text = '';
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        const arrayBuffer = await file.arrayBuffer();
        text = await extractTextFromPDF(arrayBuffer);
      } else if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.name.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        text = result.value;
      } else if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        text = await file.text();
      } else {
        throw new Error('Unsupported file type. Please upload a .txt, .pdf, or .docx file.');
      }

      if (!text.trim()) {
        throw new Error('The file seems to be empty or could not be read.');
      }

      setInputText(text);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to read file.');
      setFileName(null);
    } finally {
      setLoading(false);
    }
  };

  const clearFile = () => {
    setFileName(null);
    setInputText('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleProcess = async () => {
    if (!inputText.trim()) {
      setError('Please enter some text to summarize and generate a quiz.');
      return;
    }
    
    setLoading(true);
    setError(null);
    setResult(null);
    setUserAnswers({});
    setIsSubmitted(false);
    setSubmitError(null);
    
    try {
      const data = await summarizeAndQuiz(inputText);
      setResult(data);
    } catch (err) {
      console.error(err);
      setError('Failed to process text. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOptionSelect = (questionIdx: number, option: string) => {
    if (isSubmitted) return;
    setUserAnswers(prev => ({ ...prev, [questionIdx]: option }));
    setSubmitError(null);
  };

  const handleSubmit = () => {
    if (Object.keys(userAnswers).length < (result?.quiz.length || 0)) {
      setSubmitError('Please answer all questions before submitting.');
      return;
    }
    setSubmitError(null);
    setIsSubmitted(true);
  };

  const calculateScore = () => {
    if (!result) return 0;
    let score = 0;
    result.quiz.forEach((q, idx) => {
      if (userAnswers[idx] === q.answer) {
        score++;
      }
    });
    return score;
  };

  const reset = () => {
    setInputText('');
    setResult(null);
    setError(null);
    setUserAnswers({});
    setIsSubmitted(false);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-indigo-500/30 overflow-x-hidden relative">
      {/* Immersive Background */}
      <div className="fixed inset-0 atmosphere-bg pointer-events-none opacity-50" />
      
      {/* Navigation */}
      <nav className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-4xl">
        <div className="glass-nav rounded-full px-8 py-3 flex items-center justify-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(79,70,229,0.5)]">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight font-display">Quizify</span>
          </div>
        </div>
      </nav>

      <main className="relative pt-32 pb-20 px-4 max-w-6xl mx-auto">
        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div 
              key="hero"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-3xl mx-auto text-center space-y-12"
            >
              <div className="space-y-8">
                <h1 className="text-5xl md:text-6xl font-bold font-display leading-[1.1] tracking-tight text-glow">
                  Get Your Documents <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-violet-400">
                    Summarized With Quizify
                  </span>
                </h1>
                
                <p className="text-lg text-white/60 max-w-xl mx-auto leading-relaxed">
                  Summarize complex documents and generate interactive quizzes in seconds. 
                  Our system streamlines learning and helps you move faster.
                </p>

                <div className="glass-card rounded-2xl p-6 space-y-4 text-left relative">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-white/40 uppercase tracking-widest flex items-center gap-2">
                      <FileText className="w-3 h-3" />
                      Input Content
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                        className="hidden"
                        accept=".txt,.pdf,.docx"
                      />
                      {fileName ? (
                        <div className="flex items-center gap-2 bg-indigo-500/20 border border-indigo-500/30 px-3 py-1 rounded-full">
                          <span className="text-[10px] font-bold text-indigo-300 truncate max-w-[120px]">
                            {fileName}
                          </span>
                          <button onClick={clearFile} className="hover:text-white transition-colors">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[10px] font-bold text-white/40 hover:text-white transition-colors flex items-center gap-1.5 uppercase tracking-widest"
                        >
                          <Paperclip className="w-3 h-3" />
                          Import File
                        </button>
                      )}
                    </div>
                  </div>

                  <textarea
                    className="w-full h-40 bg-transparent border-none focus:ring-0 text-white placeholder:text-white/20 resize-none"
                    placeholder="Paste your text here or import a document..."
                    value={inputText}
                    onChange={(e) => {
                      setInputText(e.target.value);
                      if (fileName) setFileName(null);
                    }}
                  />
                  
                  <div className="flex items-center justify-between pt-4 border-t border-white/10">
                    {error ? (
                      <span className="text-xs text-red-400 flex items-center gap-1.5">
                        <AlertCircle className="w-3 h-3" />
                        {error}
                      </span>
                    ) : (
                      <span className="text-xs text-white/40">Ready to process</span>
                    )}
                    
                    <button
                      onClick={handleProcess}
                      disabled={loading}
                      className="px-8 py-3 bg-white text-black rounded-full font-bold flex items-center gap-2 hover:bg-white/90 transition-all active:scale-95 disabled:opacity-50"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          POOM!
                          <Zap className="w-4 h-4 fill-current" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="results"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-4xl mx-auto space-y-12"
            >
              {/* Summary Section */}
              <section className="glass-card rounded-3xl overflow-hidden">
                <div className="bg-white/5 px-8 py-5 border-b border-white/10 flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-xl font-bold font-display">Summary</h2>
                </div>
                <div className="p-8 prose prose-invert max-w-none prose-p:text-white/70 prose-headings:text-white prose-strong:text-indigo-300">
                  <ReactMarkdown>{result.summary}</ReactMarkdown>
                </div>
              </section>

              {/* Quiz Section */}
              <section className="space-y-6">
                <div className="flex items-center justify-between px-4">
                  <h2 className="text-3xl font-bold font-display">Quiz</h2>
                  <div className="flex items-center gap-4">
                    {isSubmitted && (
                      <div className="px-4 py-1 bg-emerald-500/20 border border-emerald-500/30 rounded-full text-emerald-300 text-sm font-bold">
                        Score: {calculateScore()} / {result.quiz.length}
                      </div>
                    )}
                    <div className="px-4 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-bold uppercase tracking-widest">
                      {result.quiz.length} Questions
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 gap-6">
                  {result.quiz.map((q, idx) => (
                    <motion.div 
                      key={idx}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="glass-card rounded-3xl p-8 hover:bg-white/[0.07] transition-colors"
                    >
                      <div className="flex items-start gap-6">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0 text-indigo-300 font-bold">
                          {idx + 1}
                        </div>
                        <div className="flex-1 space-y-6">
                          <p className="text-xl font-medium leading-relaxed">
                            {q.question}
                          </p>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {q.options?.map((opt, optIdx) => {
                              const isSelected = userAnswers[idx] === opt;
                              const isCorrect = isSubmitted && opt === q.answer;
                              const isWrong = isSubmitted && isSelected && opt !== q.answer;

                              return (
                                <button 
                                  key={optIdx}
                                  onClick={() => handleOptionSelect(idx, opt)}
                                  disabled={isSubmitted}
                                  className={cn(
                                    "p-4 rounded-2xl border text-left text-sm flex items-center gap-4 transition-all",
                                    isSelected ? "bg-indigo-500/20 border-indigo-500/50 text-white" : "bg-white/5 border-white/5 text-white/70 hover:border-white/20",
                                    isCorrect && "bg-emerald-500/20 border-emerald-500/50 text-emerald-300",
                                    isWrong && "bg-red-500/20 border-red-500/50 text-red-300"
                                  )}
                                >
                                  <div className={cn(
                                    "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold transition-colors",
                                    isSelected ? "bg-indigo-500 text-white" : "bg-white/5 border border-white/10 text-white/40"
                                  )}>
                                    {String.fromCharCode(65 + optIdx)}
                                  </div>
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>

                {!isSubmitted && (
                  <div className="flex flex-col items-center gap-4 pt-8">
                    <AnimatePresence>
                      {submitError && (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="text-red-400 text-sm font-medium flex items-center gap-2"
                        >
                          <AlertCircle className="w-4 h-4" />
                          {submitError}
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <button
                      onClick={handleSubmit}
                      className="px-12 py-4 bg-indigo-600 text-white rounded-full font-bold text-lg hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 transition-all active:scale-95"
                    >
                      Submit Quiz
                    </button>
                  </div>
                )}

                {isSubmitted && (
                  <div className="flex justify-center pt-8">
                    <button
                      onClick={reset}
                      className="px-12 py-4 bg-white text-black rounded-full font-bold text-lg hover:bg-white/90 transition-all active:scale-95"
                    >
                      Try Another Text
                    </button>
                  </div>
                )}
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="max-w-6xl mx-auto px-4 py-12 border-t border-white/5 flex items-center justify-center text-white/40 text-[10px] uppercase tracking-[0.2em] font-bold">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4" />
          <span>Quizify © 2026</span>
        </div>
      </footer>
    </div>
  );
}
