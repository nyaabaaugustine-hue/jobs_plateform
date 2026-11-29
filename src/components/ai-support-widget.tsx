'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import {
    X,
    Sparkles,
    TrendingUp,
    ChevronUp,
    Briefcase,
    FileText,
    Target,
    ArrowUp,
    Wand2,
    Search,
    MessageCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { usePathname } from 'next/navigation';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { runCareerAssistant } from '@/lib/actions';

type Message = {
    id: number;
    sender: 'user' | 'ai';
    text: string;
    image?: string;
    isIntro?: boolean;
    isWhatsApp?: boolean;
};

const QUICK_ACTIONS = [
    { id: 'smart_job_match', label: 'Smart Job Match', icon: Search, category: 'Search', color: 'text-blue-300' },
    { id: 'optimize_cv', label: 'Optimize My CV', icon: FileText, category: 'Resume', color: 'text-violet-300' },
    { id: 'interview_prep', label: 'Interview Prep', icon: Target, category: 'Growth', color: 'text-emerald-300' },
    { id: 'whatsapp_chat', label: 'WhatsApp Chat', icon: MessageCircle, category: 'Direct', color: 'text-green-300', isWhatsApp: true },
    { id: 'salary_insights', label: 'Salary Insights', icon: TrendingUp, category: 'Market', color: 'text-amber-300' },
    { id: 'career_roadmap', label: 'Career Roadmap', icon: Briefcase, category: 'Growth', color: 'text-cyan-300' },
];

export default function AISupportWidget() {
    const [mounted, setMounted] = useState(false);
    const { user } = useNeonAuth();
    const pathname = usePathname();

    const [isOpen, setIsOpen] = useState(false);
    const [showActions, setShowActions] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const abenaAvatar = "https://res.cloudinary.com/dwsl2ktt2/image/upload/v1771168493/eds_bjytks.png";
    const introImage = "https://res.cloudinary.com/dwsl2ktt2/image/upload/v1771205327/straight_yqwg78.png";
    const whatsAppNumber = "+233541988383";

    const isDashboardPage = pathname.startsWith('/admin') || pathname.startsWith('/dashboard') || pathname.startsWith('/employer') || pathname === '/hilladmin' || pathname === '/login' || pathname === '/register';

    useEffect(() => { setMounted(true); }, []);

    const scrollToBottom = () => {
        if (!messagesEndRef.current) return;
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    };

    const handleSendMessage = async (text: string, toolId?: string, isWhatsAppAction = false) => {
        if (isWhatsAppAction) {
            window.open(`https://wa.me/${whatsAppNumber.replace(/\D/g, '')}`, '_blank');
            return;
        }

        if (!text.trim()) return;

        const userMsg: Message = { id: Date.now(), sender: 'user', text };
        setMessages(prev => [...prev, userMsg]);
        setInputValue('');
        setIsTyping(true);
        setShowActions(false);

        const history = messages.map(m => ({
            role: m.sender === 'ai' ? 'ai' as const : 'user' as const,
            text: m.text
        }));

        try {
            const response = await runCareerAssistant({
                query: text,
                toolId: toolId,
                isLoggedIn: !!user,
                userData: user ? {
                    name: user.displayName || undefined,
                    professionalTitle: 'Senior Professional',
                    skills: ['React', 'Next.js', 'TypeScript'],
                } : undefined,
                history
            });

            setMessages(prev => [...prev, { id: Date.now() + 1, sender: 'ai', text: response.text }]);
        } catch (error) {
            setMessages(prev => [...prev, { id: Date.now() + 1, sender: 'ai', text: "I'm ready to help you with your career strategy. What area would you like to explore first?" }]);
        } finally {
            setIsTyping(false);
        }
    };

    useEffect(() => {
        if (isOpen && messages.length === 0) {
            const welcomeText = "Welcome to Chapel Hill! I'm Abena, your AI career strategist. How can I help you accelerate your growth today?";

            setMessages([{
                id: 1,
                sender: 'ai',
                text: welcomeText,
                image: introImage,
                isIntro: true
            }]);
        }

        if (isOpen) {
            const timer = setTimeout(scrollToBottom, 300);
            return () => clearTimeout(timer);
        }
    }, [isOpen, user, messages.length]);

    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(scrollToBottom, 100);
            return () => clearTimeout(timer);
        }
    }, [messages, isTyping, isOpen]);

    // Escape closes the panel and desktop focus lands in the composer.
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        const focusTimer = window.matchMedia('(min-width: 640px)').matches
            ? setTimeout(() => inputRef.current?.focus(), 320)
            : undefined;
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            if (focusTimer) clearTimeout(focusTimer);
        };
    }, [isOpen]);

    if (!mounted || isDashboardPage) return null;

    return (
        <div className="fixed bottom-[152px] right-3 z-[100] flex flex-col items-end sm:bottom-[190px] sm:right-6">
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        role="dialog"
                        aria-label="Abena AI, career assistant"
                        initial={{ opacity: 0, scale: 0.94, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: 16 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                        className="mb-3 flex h-[min(520px,calc(100dvh_-_13rem))] w-[min(88vw,360px)] flex-col overflow-hidden rounded-[1.75rem] border border-[#222B3A] bg-[#0B0F17] shadow-[0_24px_60px_rgba(2,6,23,0.45)] sm:h-[min(520px,calc(100dvh_-_16rem))]"
                    >
                        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#222B3A] bg-[#111725] px-4 py-3">
                            <div className="flex items-center gap-3">
                                <div className="relative">
                                    <Image
                                        src={abenaAvatar}
                                        alt=""
                                        width={40}
                                        height={40}
                                        className="h-10 w-10 rounded-full object-cover ring-2 ring-[#26303F]"
                                    />
                                    <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#111725] bg-emerald-400" aria-hidden />
                                </div>
                                <div>
                                    <h3 className="font-headline text-[15px] font-bold leading-tight tracking-tight text-white">Abena AI</h3>
                                    <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-sky-300">
                                        <Sparkles className="h-3 w-3" aria-hidden />
                                        Online · Career strategist
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                aria-label="Close assistant"
                                className="grid h-9 w-9 place-items-center rounded-full text-slate-400 transition-colors hover:bg-[#1F2735] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                            >
                                <X className="h-4 w-4" strokeWidth={2.5} />
                            </button>
                        </div>

                        <div
                            role="log"
                            aria-live="polite"
                            aria-label="Conversation with Abena"
                            className="flex-1 space-y-4 overflow-y-auto px-4 py-4 scrollbar-hide"
                        >
                            {messages.map((m) => (
                                <div key={m.id} className={cn("flex gap-2", m.sender === 'user' ? "justify-end" : "justify-start")}>
                                    {m.sender === 'ai' && (
                                        <Image
                                            src={abenaAvatar}
                                            alt=""
                                            width={24}
                                            height={24}
                                            className="mt-0.5 h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-[#26303F]"
                                        />
                                    )}
                                    <div className={cn("flex min-w-0 flex-col", m.sender === 'user' ? "items-end" : "items-start")}>
                                        {m.isIntro && m.image ? (
                                            <div className="w-full max-w-[268px] overflow-hidden rounded-2xl border border-[#222B3A] bg-[#141A24]">
                                                <div className="relative aspect-[3/4] w-full">
                                                    <Image
                                                        src={m.image}
                                                        alt="Abena, your AI career strategist"
                                                        fill
                                                        sizes="268px"
                                                        className="object-cover object-top"
                                                        priority
                                                    />
                                                </div>
                                                <p className="border-t border-[#222B3A] px-3.5 py-3 text-[12.5px] font-medium leading-relaxed text-slate-100">
                                                    {m.text}
                                                </p>
                                            </div>
                                        ) : (
                                            <div
                                                className={cn(
                                                    "max-w-[92%] px-3.5 py-2.5 text-[13px] leading-relaxed",
                                                    m.sender === 'user'
                                                        ? "rounded-2xl rounded-br-md bg-[#2563EB] font-semibold text-white"
                                                        : "rounded-2xl rounded-bl-md border border-[#222B3A] bg-[#141A24] font-normal text-slate-100"
                                                )}
                                            >
                                                {m.text}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                            {isTyping && (
                                <div className="flex items-center gap-2">
                                    <Image
                                        src={abenaAvatar}
                                        alt=""
                                        width={24}
                                        height={24}
                                        className="h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-[#26303F]"
                                    />
                                    <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-[#222B3A] bg-[#141A24] px-3.5 py-3" aria-label="Abena is typing">
                                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300 [animation-delay:-0.3s]" />
                                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300 [animation-delay:-0.15s]" />
                                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300" />
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} className="h-px w-full" />
                        </div>

                        <div className="relative shrink-0">
                            <AnimatePresence>
                                {showActions && (
                                    <motion.div
                                        id="abena-quick-actions"
                                        initial={{ y: "100%" }}
                                        animate={{ y: 0 }}
                                        exit={{ y: "100%" }}
                                        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                                        className="absolute bottom-0 left-0 right-0 z-50 max-h-[420px] overflow-y-auto rounded-t-2xl border-t border-[#222B3A] bg-[#111725] p-4 shadow-2xl scrollbar-hide"
                                    >
                                        <div className="mb-3 flex items-center justify-between">
                                            <h4 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300">
                                                <Wand2 className="h-3.5 w-3.5 text-sky-300" aria-hidden />
                                                Abena tools
                                            </h4>
                                            <button
                                                type="button"
                                                onClick={() => setShowActions(false)}
                                                aria-label="Close quick actions"
                                                className="grid h-7 w-7 place-items-center rounded-full text-slate-400 transition-colors hover:bg-[#1F2735] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            {QUICK_ACTIONS.map((action, i) => (
                                                <button
                                                    type="button"
                                                    key={i}
                                                    onClick={() => handleSendMessage(action.label, action.id, action.isWhatsApp)}
                                                    className="group flex items-center gap-2.5 rounded-xl border border-[#26303F] bg-[#141A24] p-2.5 text-left transition-colors hover:bg-[#1A2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                                                >
                                                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#1F2735]">
                                                        <action.icon className={cn("h-4 w-4", action.color)} aria-hidden />
                                                    </span>
                                                    <span className="min-w-0">
                                                        <span className="block truncate text-[12px] font-semibold leading-tight text-white">{action.label}</span>
                                                        <span className={cn("mt-0.5 block text-[9px] font-bold uppercase tracking-[0.14em]", action.color)}>{action.category}</span>
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <div className="border-t border-[#222B3A] bg-[#0E1420] p-4">
                                <div className="flex flex-col gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setShowActions(!showActions)}
                                        aria-expanded={showActions}
                                        aria-controls="abena-quick-actions"
                                        className="flex w-full items-center justify-between rounded-xl border border-[#26303F] bg-[#141A24] px-3 py-2 transition-colors hover:bg-[#1A2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                                    >
                                        <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-200">
                                            <Wand2 className="h-3.5 w-3.5 text-sky-300" aria-hidden />
                                            Quick actions
                                        </span>
                                        <ChevronUp className={cn("h-4 w-4 text-slate-400 transition-transform duration-200", showActions && "rotate-180")} aria-hidden />
                                    </button>

                                    <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(inputValue); }} className="relative">
                                        <Input
                                            ref={inputRef}
                                            aria-label="Ask Abena a question"
                                            placeholder="Ask Abena anything..."
                                            className="h-12 rounded-2xl border-[#26303F] bg-[#141A24] pl-4 pr-14 text-[13px] font-medium text-white transition-colors placeholder:text-slate-400 focus-visible:border-[#3B82F6] focus-visible:ring-2 focus-visible:ring-[#3B82F6]/30"
                                            value={inputValue}
                                            onChange={(e) => setInputValue(e.target.value)}
                                            disabled={isTyping}
                                        />
                                        <button
                                            type="submit"
                                            aria-label="Send message"
                                            disabled={!inputValue.trim() || isTyping}
                                            className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-[#2563EB] text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] disabled:opacity-40"
                                        >
                                            <ArrowUp className="h-4 w-4" strokeWidth={2.75} aria-hidden />
                                        </button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                aria-label={isOpen ? 'Close AI assistant' : 'Open AI assistant'}
                aria-expanded={isOpen}
                className={cn(
                    "grid h-11 w-11 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] focus-visible:ring-offset-2 sm:h-12 sm:w-12",
                    isOpen
                        ? "bg-[#1F2735] text-white ring-1 ring-[#26303F] hover:bg-[#26303F]"
                        : "bg-[#1D4ED8] p-[3px] hover:bg-[#2563EB]"
                )}
            >
                {isOpen ? (
                    <X className="h-5 w-5" strokeWidth={2.75} aria-hidden />
                ) : (
                    <Image
                        src={abenaAvatar}
                        alt="Abena AI"
                        width={48}
                        height={48}
                        className="h-full w-full rounded-full object-cover"
                    />
                )}
            </button>
        </div>
    );
}
