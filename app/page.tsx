
'use client';

import { requestedTeam } from '../lib/latest-match';
import { resultScope, resultDetail, wantsNews } from '../lib/result-context';

import { statisticalTurn } from '../lib/football-stats';
import { visibleAnswer, nextReplyFrame } from '../lib/reply-display';

import { canResumeLive, liveRead, LIVE_KEY, type LiveRead } from '../lib/live-stats-client';
import { liveStatsTeams } from '../lib/live-stats-intent';
import { pollVisibleChatJob } from '../lib/visible-chat-job';
import { pendingChatJob, type PendingChatJob } from '../lib/pending-chat-job';
import { statsFollowup, statsQuestion, summaryFixture, type SummaryFixture } from '../lib/match-followup';
import { careerExample, careerFollowup, careerQuestions } from '../lib/football-trivia';
import { archiveTurn } from '../lib/football-archive';
import { worldTurn, clubDetail } from '../lib/world-football';
import { clubHistoryAnswer, riyadhDateAnswer } from '../lib/club-history-facts';
import { fanTurn } from '../lib/fan-language';
import { clubFollowup, clubQuestions } from '../lib/club-turn';
import { leagueFollowup, tableQuestions, tableFollowup } from '../lib/league-followup';
import { finalAnswer, finalQuestions, finalResearchQuery } from '../lib/final-results';
import { followupTopic, nextTopic, previousReferences, sportQuestions } from '../lib/ask-context';
import { instantMath, mathTurn } from '../lib/sports-math';
import { quickExplanation, quickContinuation, conceptQuestions, definitionFollowup, rankingFollowup, sportContext } from '../lib/sports-replies';
import { replyPhase, waitLabel, type ReplyPhase } from '../lib/reply-flow';
import { answerLocale, researchQuestion } from '../lib/club-search';
import { startChatJob } from '../lib/chat-job-start';
import { playerFollowUpQuestions, shouldFetchAutomaticImage } from '../lib/chat-followups';
import { footballTriviaIntent, playerLookupSeed } from '../lib/chat-intent';

import { consumeChatStream, createChatAnswer, normalizePlayerMarkup } from '../lib/chat-stream';

import { introArtwork } from './intro-artwork';

import AppIcon, { SportIconText } from './components/AppIcon';
import ReadAloudButton from './components/ReadAloudButton';
import NotificationSettings from './components/NotificationSettings';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  SignInButton,
  SignedIn,
  SignedOut,
  UserButton,
  useUser,
} from '@clerk/nextjs';

import LiveSportsWidget from './components/LiveSportsWidget';
import { appLanguageKey, type AppLanguage } from '../lib/app-language';
import LiveMatchCenter from './components/LiveMatchCenter';
import LeagueDashboard from './components/LeagueDashboard';
import StandingsExplorer from './components/StandingsExplorer';
import HighlightsPicker from './components/HighlightsPicker';
import { COMPETITIONS, resolveStandingsRequest } from '../lib/competitions';
import { matchCardDisplay } from '../lib/match-card-display';
import MatchReport from './components/MatchReport';
import MatchHighlightCard from './components/MatchHighlightCard';
import ChatVideoCard from './components/ChatVideoCard';
import ChatImageCard from './components/ChatImageCard';
import FootballNewsCards from './components/FootballNewsCards';
import AutoChatImage from './components/AutoChatImage';
import MatchPoster from './components/MatchPoster';
import DocumentaryVideo from './components/DocumentaryVideo';
import { MatchVisualDemo } from './components/MatchVisualReport';
import PlayerComparison from './components/PlayerComparison';
import PlayerProfile from './components/PlayerProfile';
import TacticalLesson from './components/TacticalLesson';
import TrainingDrillWidget from './components/TrainingDrillWidget';
import AnalysisStory from './components/AnalysisStory';
import { analysisModeForQuery, splitAnalysisStory } from '../lib/analysis-story';
import { LESSON_CHOICES, resolveTacticalRequest } from '../lib/tactical-lessons';
import { summaryPresentationMode, youtubeVideoId } from '../lib/summary-presentation';

type Language = 'ar' | 'en';
type DataRecord = Record<string, unknown>;

interface Message {
  role: 'user' | 'assistant';
  content: string;
  userQuery?: string;
  clubQuery?: string;
  askTopic?: string;
  imageUrls?: string[];
  requestFailed?: boolean;
  liveRead?: LiveRead;
  streamOwner?: string | null;
  feedback?: 'like' | 'dislike' | null;
  thinkingTime?: number;
  highlightFixture?: SummaryFixture;
  resultFixture?: SummaryFixture;
  highlightVideo?: { url: string; title?: string; channel?: string; canEmbed?: boolean };
}

interface ChatSession {
  id: string;
  title: string;
  conversationId: string;
  messages: Message[];
  updatedAt: string;
}

interface AttachedFile {
  file: File;
  url: string;
}

const STORAGE_KEY = 'aifball_chat_history_v12';
const THEME_KEY = 'aifball_theme';
type ThemePreference = 'system' | 'light' | 'dark';

const GREETING =
  'مرحبا، الله حيه، أنا فوتبلاي مساعدك الرياضي. ماذا تريد أن تعرف؟';

const LEAGUES: Record<string, string> = Object.fromEntries(Object.entries(COMPETITIONS).map(([code, item]) => [code, item.ar]));
const LEAGUES_EN: Record<string, string> = Object.fromEntries(Object.entries(COMPETITIONS).map(([code, item]) => [code, item.en]));

function detectLanguage(query?: string): Language {
  if (!query?.trim()) return 'ar';

  const arabicCount = (query.match(/[\u0600-\u06FF]/g) || []).length;
  const latinCount = (query.match(/[a-zA-Z]/g) || []).length;

  return latinCount > arabicCount ? 'en' : 'ar';
}

function resolveLanguage(
  explicitLanguage: string | undefined,
  userQuery?: string
): Language {
  const value = explicitLanguage?.trim().toLowerCase();

  if (value === 'ar' || value?.startsWith('ar-')) return 'ar';
  if (value === 'en' || value?.startsWith('en-')) return 'en';

  return detectLanguage(userQuery);
}

function normalizeSeason(value?: string): string {
  const season = value?.trim() || '2026';

  if (/^\d{4}$/.test(season)) return season;

  const range = season.match(/^(\d{4})\s*[-/]\s*(\d{2}|\d{4})$/);

  if (range) return range[1];

  return '2026';
}

function ReplyClock({stage, english, writing}: {stage:ReplyPhase;english:boolean;writing:boolean}) {
  // Isolate ticks from the message list. Recalculate elapsed time, not the
  // number of timer ticks, when Safari wakes after suspending the tab.
  const [begin] = useState(() => performance.now());
  const [seconds,setSeconds] = useState(0);
  useEffect(()=>{
    const tick = () => setSeconds(Math.floor((performance.now()-begin)/1000));
    const timer = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange',tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange',tick); };
  },[begin]);
  const label = writing ? (english ? 'Writing…' : 'أكتب الرد…')
    : stage==='search' ? (english ? 'Searching…' : 'أبحث عن المعلومة…')
    : stage==='read' ? (english ? 'Checking…' : 'أتحقّق من التفاصيل…')
    : waitLabel(stage,english);
  return <div className="ask-activity">
    <span role="status">{label}</span>
    <span role="timer" aria-live="off" dir="auto">{seconds}{english?' s':' ث'}</span>
  </div>;
}

function asRecord(value: unknown): DataRecord | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as DataRecord;
}

function AiFBallLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dimensions = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  return <img src="/MagicEraser_batch_000.png" alt="شعار فوتبلاي" className={`${dimensions} shrink-0 object-contain`} decoding="async" />;
}

function OriginalBrandLogo({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  return <img src="/MagicEraser_batch_000.png" alt="شعار فوتبلاي" width={size === 'lg' ? 112 : 40} height={size === 'lg' ? 112 : 40} className={size === 'lg' ? 'h-28 w-28 object-contain' : 'h-10 w-10 shrink-0 object-contain'} decoding="async" />;
}

function safeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function attrsOf(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z_][\w-]*)\s*=\s*(["'])(.*?)\2/g;

  for (const match of tag.matchAll(regex)) {
    attrs[match[1].toLowerCase()] = match[3];
  }

  return attrs;
}

const StreamingFadeContext = React.createContext(false);

function FadeWords({ text }: { text: string }) {
  const streaming = React.useContext(StreamingFadeContext);
  // Keep existing word nodes stable as the current line grows.
  const wasStreaming = useRef(streaming);
  if (!streaming && !wasStreaming.current) return <SportIconText text={text}/>;
  return <>{text.split(/(\s+)/u).map((word, index) =>
    !word || /^\s+$/u.test(word) ? word :
      <span key={index} className={streaming ? 'aifball-stream-word' : undefined}><SportIconText text={word}/></span>
  )}</>;
}

function InlineText({ value, isDark }: { value: string; isDark: boolean }) {
  const pieces = value.split(
    /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>]+|\*\*[^*]+\*\*)/g
  );

  return (
    <>
      {pieces.map((part, index) => {
        const mdLink = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);

        if (mdLink) {
          const href = safeUrl(mdLink[2]);
          return href ? (
            <a
              key={index}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-500 underline break-all"
            >
              {mdLink[1]}
            </a>
          ) : <span key={index}>{part}</span>;
        }

        if (/^https?:\/\//.test(part)) {
          const href = safeUrl(part);
          return href ? (
            <a
              key={index}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-500 underline break-all"
            >
              {part}
            </a>
          ) : <span key={index}>{part}</span>;
        }

        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong
              key={index}
              className="font-bold text-inherit"
            >
              <FadeWords text={part.slice(2, -2)}/>
            </strong>
          );
        }

        return <React.Fragment key={index}><FadeWords text={part}/></React.Fragment>;
      })}
    </>
  );
}

function MarkdownTable({
  lines,
  isDark,
  lang = 'ar',
}: {
  lines: string[];
  isDark: boolean;
  lang?: Language;
}) {
  const streaming = React.useContext(StreamingFadeContext);
  const cells = (line: string) =>
    line.trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split(/(?<!\\)\|/)
      .map((value) => value.trim().replace(/\\\|/g, '|'));

  const rows = lines.map(cells);
  const divider = (row: string[]) =>
    row.every((cell) => /^:?-{3,}:?$/.test(cell));

  const header = rows[0] || [];
  const hasSeparator = rows.length > 1 && divider(rows[1]);
  const data = rows.slice(hasSeparator ? 2 : 1);

  return (
    <div
      dir={lang === 'en' ? 'ltr' : 'rtl'}
      data-layout={header.length > 3 ? "records" : "compact"}
      className="ask-data w-full max-w-full custom-scrollbar"
      tabIndex={0}
    >
      <StreamingFadeContext.Provider value={false}>
      <table
        className={`w-full min-w-max text-xs sm:text-sm border-collapse ${
          lang === 'en' ? 'text-left' : 'text-right'
        }`}
      >
        <thead>
          <tr className={`${isDark ? 'bg-emerald-950/50' : 'bg-emerald-50'} ${streaming ? 'aifball-stream-row' : ''}`}>
            {header.map((cell, index) => (
              <th
                key={index}
                className="px-1.5 py-1.5 sm:px-3 sm:py-3 font-bold border-b border-emerald-500/20"
              >
                <InlineText value={cell} isDark={isDark} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, index) => (
            <tr
              key={index}
              data-total={/^(?:الإجمالي|الاجمالي|المجموع|total)$/i.test(row[0]?.replace(/\*/g,'').trim() || '') ? '' : undefined}
              className={`${isDark ? 'odd:bg-white/[0.025] border-b border-white/5' : 'odd:bg-gray-50 border-b border-gray-100'} ${streaming ? 'aifball-stream-row' : ''}`}
            >
              {header.map((_, cellIndex) => (
                <td key={cellIndex} className="px-3 py-2.5">
                  {cellIndex > 0 && header.length > 3 &&
                    <span aria-hidden="true" className="ask-field">{header[cellIndex].replace(/\*\*/g,'')}</span>}
                  <InlineText value={row[cellIndex] || '—'} isDark={isDark} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </StreamingFadeContext.Provider>
    </div>
  );
}

function renderFormattedText(
  text: string,
  isDark: boolean,
  onSuggestionClick?: (query: string) => void,
  userQuery?: string,
  isStreaming = false
): React.ReactNode[] {
  text = normalizePlayerMarkup(text);
  const storyParts = splitAnalysisStory(text);
  if (storyParts.some(part => part.kind !== 'text')) {
    return storyParts.flatMap((part, index): React.ReactNode[] => {
      if (part.kind === 'text') return [<React.Fragment key={`analysis-text-${index}`}>{renderFormattedText(part.text, isDark, onSuggestionClick, userQuery, isStreaming)}</React.Fragment>];
      if (part.kind === 'story') return [<AnalysisStory key={`analysis-${index}`} data={part.data} isDark={isDark} />];
      if (part.kind === 'pending' && (part.data || part.text)) return [<div key={`analysis-partial-${index}`}>{part.data ? <AnalysisStory data={part.data} isDark={isDark} /> : renderFormattedText(part.text || '', isDark, undefined, userQuery, false)}<p role={isStreaming ? 'status' : 'alert'} className="text-xs text-amber-600 my-3 leading-7">{isStreaming ? 'يستمر إعداد بقية التحليل…' : 'انقطع الرد قبل اكتماله؛ عُرض الجزء الذي وصل دون استكمال أو تخمين.'}</p></div>];
      if (part.kind === 'invalid' && part.text) return [<div key={`analysis-fallback-${index}`}><p className="text-xs text-amber-600 mb-3">تعذّر عرض الملاعب؛ يظهر الشرح المكتوب المتاح دون الرسم.</p>{renderFormattedText(part.text, isDark, undefined, userQuery, false)}</div>];
      return [<p key={`analysis-status-${index}`} role={isStreaming ? 'status' : 'alert'} className="my-3 text-sm text-emerald-500 leading-7">{part.kind === 'pending' && isStreaming ? 'يجري إعداد الشرح والملاعب التوضيحية…' : 'لم يكتمل تنسيق هذا التحليل أو لم تصل بيانات صالحة للملاعب. أعد طلب التحليل؛ لن تُعرض بيانات ناقصة.'}</p>];
    });
  }
  const card = matchCardDisplay(text);
  if (card) text = card.tag;
  const defaultLanguage = detectLanguage(userQuery);
  const summaryMode = summaryPresentationMode(userQuery || text);
  const youtubeIds = new Set<string>();
  const imageUrls = new Set<string>();
  const summaryTags: string[] = [];

  // Preserve structured match-summary tags so their video URLs stay attached
  // to the correct match instead of being collected as unrelated page videos.
  // Shield all structured components before extracting prose media URLs.
  const protectedSummaryTags = text.replace(
    /<aifball-[\w-]+\b[^>]*\/?>/gi,
    (tag) => {
      const index = summaryTags.push(tag) - 1;
      return `AIFBALLSUMMARYTAGTOKEN${index}END`;
    }
  );

  const youtubeRegex =
    /(?:https?:\/\/)?(?:www\.)?(?:m\.)?(?:youtube\.com\/(?:watch\?[^\s)]*?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/gi;

  const removeYoutube = protectedSummaryTags
    .replace(/\[([^\]]*)\]\((https?:\/\/(?:www\.)?(?:m\.)?(?:youtube\.com|youtu\.be)\/[^\s)]+)\)/gi, (full, _label: string, url: string) => {
      const id = youtubeVideoId(url);
      if (!id) return full;
      youtubeIds.add(id);
      return '';
    })
    .replace(youtubeRegex, (_full, id: string) => {
      youtubeIds.add(id);
      return '';
    });

  // Display images already returned by the assistant; no image search.
  const imageCandidate = (raw: string) => {
    const cleaned = raw.replace(/[.,;!?]+$/, '');
    const parsed = safeUrl(cleaned);
    if (!parsed) return null;
    try {
      return /\.(?:png|jpe?g|gif|webp|avif|svg)$/i.test(new URL(parsed).pathname) ? parsed : null;
    } catch { return null; }
  };
  const withoutMedia = removeYoutube
    .replace(/\bimage_url\s*[:=]\s*["']?\s*(https?:\/\/[^\s"']+)/gi, (match, rawUrl: string) => {
      const url = safeUrl(rawUrl.replace(/[.,;!?]+$/, ''));
      if (!url) return match;
      imageUrls.add(url);
      return '';
    })
    .replace(/!?\[[^\]]*\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>"')\]]+/gi, (match, markdownUrl: string | undefined) => {
      const url = imageCandidate(markdownUrl || match);
      if (!url) return match;
      imageUrls.add(url);
      return '';
    })
    .replace(/AIFBALLSUMMARYTAGTOKEN(\d+)END/g, (_token, index: string) => summaryTags[Number(index)] || '');

  const elements: React.ReactNode[] = [];
  const lines = withoutMedia.replace(/\r\n/g, '\n').split('\n');
  const tableLine = (line: string) => /^\s*\|.+\|\s*$/.test(line);
  const isDivider = (line: string) =>
    /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line);

  let codeFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      codeFence = !codeFence;
      continue;
    }

    if (codeFence) {
      elements.push(
        <pre key={i} className="whitespace-pre-wrap text-xs">
          {line}
        </pre>
      );
      continue;
    }

    if (!trimmed) {
      elements.push(<div key={i} className="h-2" />);
      continue;
    }

    if (tableLine(line)) {
      const group = [line];

      while (i + 1 < lines.length && tableLine(lines[i + 1])) {
        group.push(lines[++i]);
      }

      if (group.length >= 2 && isDivider(group[1])) {
        elements.push(
          <MarkdownTable
            key={`table-${i-group.length+1}`}
            lines={group}
            isDark={isDark}
            lang={defaultLanguage}
          />
        );
      } else {
        elements.push(
          <pre
            key={`raw-table-${i}`}
            className="overflow-x-auto whitespace-pre-wrap text-xs"
          >
            {group.join('\n')}
          </pre>
        );
      }
      continue;
    }

    const tag = trimmed.match(
      /^<(aifball-[\w-]+)\b[^>]*\/?>(?:<\/\1>)?$/i
    );

    if (tag) {
      const name = tag[1].toLowerCase();
      const attrs = attrsOf(trimmed);
      const league = attrs.league?.trim().toLowerCase() || 'ksa.1';
      const lang = resolveLanguage(
        attrs.lang || attrs.language || attrs.locale,
        userQuery
      );

      if (name === 'aifball-livescores') {
        const date = ['today', 'yesterday', 'tomorrow'].includes(attrs.date)
          ? attrs.date
          : 'today';

        if (COMPETITIONS[league]?.searchOnly) {
          const sourceUrl = COMPETITIONS[league]?.officialUrl;
          elements.push(<p key={i} className="my-3 text-sm text-amber-500">
            بيانات هذه البطولة تُسترجع من مصدرها الرسمي داخل الرد الكتابي، ولا تتوفر لها لوحة نتائج مباشرة موثقة حالياً.
            {sourceUrl && <> <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">المصدر الرسمي</a></>}
          </p>);
          continue;
        }

        elements.push(
          <div key={i} className="my-5 w-full">
            <LiveSportsWidget
              date={date}
              isDark={isDark}
              league={league}
            />
          </div>
        );
        continue;
      }

      if (name === 'aifball-standings') {
        const season = attrs.season?.trim() ? normalizeSeason(attrs.season) : '';

        if (COMPETITIONS[league]?.searchOnly && !COMPETITIONS[league]?.standingsSource) {
          const sourceUrl = COMPETITIONS[league]?.officialUrl;
          elements.push(<p key={i} className="my-3 text-sm text-amber-500">
            جدول هذه البطولة يُعرض كسرد أو جدول مكتوب بعد التحقق من المصدر الرسمي؛ لا تتوفر لها لوحة ترتيب تفاعلية موثقة حالياً.
            {sourceUrl && <> <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">المصدر الرسمي</a></>}
          </p>);
          continue;
        }
        const leagueName =
          lang === 'en'
            ? LEAGUES_EN[league] || league
            : LEAGUES[league] || league;

        elements.push(
          <div key={i} className="my-5 w-full">
            <LeagueDashboard
              showAttribution={false}
              isDark={isDark}
              leagueCode={league}
              leagueName={leagueName}
              season={season}
              lang={lang}
            />
          </div>
        );
        continue;
      }

      if (name === 'aifball-analysis-demo') {
        elements.push(<MatchVisualDemo key={i} isDark={isDark} />);
        continue;
      }

      if (name === 'aifball-match-report' || name === 'aifball-shotmap') {
        const matchName = attrs.match;
        const matchUrl = safeUrl(attrs.match_url || '');
        const is365 =
          matchUrl &&
          /^([\w-]+\.)*(espn\.com|sofascore\.com|365scores\.com)$/i.test(
            new URL(matchUrl).hostname
          );

        if (!matchName || (matchUrl && !is365 && !(attrs.event && attrs.league))) {
          elements.push(
            <p key={i} className="my-2 text-amber-500">
              {lang === 'en'
                ? 'Unable to display match details: a valid match link is required.'
                : `تعذر عرض ${
                    name === 'aifball-shotmap'
                      ? 'خريطة التسديدات'
                      : 'تقرير المباراة'
                  }: رابط المباراة غير متوفر أو غير صالح.`}
            </p>
          );
          continue;
        }

        elements.push(
          <div key={i} className="my-5 w-full">
            <MatchReport
              matchName={matchName}
              statsFallback={card ? () => renderFormattedText(card.fallback, isDark, undefined, userQuery) : undefined}
              autoMatchUrl={matchUrl || undefined}
              playerName={attrs.player_name}
              clipUrl={attrs.clip_url}
              eventId={attrs.event}
              initialView={/حلل|تحليل|analy[sz]e|analysis/i.test(userQuery || '') ? 'analysis' : 'overview'}
              leagueCode={attrs.league}
              isDark={isDark}
            />
          </div>
        );
        continue;
      }

      if (name === 'aifball-player') {
        const playerName = attrs.name || attrs.player;
        if (playerName) {
          elements.push(
            <div key={i} className="my-5">
              <PlayerProfile playerName={playerName} requestQuery={userQuery} seasons={attrs.seasons} selectedSeason={attrs.selected_season} details={attrs} isDark={isDark} />
            </div>
          );
        }
        continue;
      }

      if (name === 'aifball-compare') {
        if (attrs.player1 && attrs.player2) {
          elements.push(
            <div key={i} className="my-5">
              <PlayerComparison
                player1={attrs.player1}
                player2={attrs.player2}
                isDark={isDark}
              />
            </div>
          );
        }
        continue;
      }

      if (name === 'aifball-tactics' || name === 'aifball-training') {
        const lessonName = attrs.lesson || attrs.name || attrs.drill || '';
        elements.push(name === 'aifball-training'
          ? <TrainingDrillWidget key={i} drillName={lessonName} isDark={isDark} />
          : <TacticalLesson key={i} name={lessonName} isDark={isDark} />);
        continue;
      }

      if (name === 'aifball-photo') {
        const photo = safeUrl(attrs.image);
        const source = safeUrl(attrs.source);
        if (!source?.startsWith('https://')) continue;
        const preview = '/api/photo-preview?source=' + encodeURIComponent(source);
        const candidates = [...new Set([photo, safeUrl(attrs.alternate_image)]
          .filter((url): url is string => Boolean(url?.startsWith('https://'))))];
        candidates.push(preview);
        const imageSrc = candidates[0];
        elements.push(
          <figure key={i} dir="rtl" className="my-4 overflow-hidden rounded-2xl border border-emerald-700/50">
            <img src={imageSrc} alt={attrs.caption || 'صورة كروية'} loading="lazy" referrerPolicy="no-referrer"
              className="max-h-[36rem] w-full bg-black object-contain"
              onError={(event) => {
                const img = event.currentTarget;
                const next = candidates[candidates.indexOf(img.getAttribute('src') || '') + 1];
                if (next) img.src = next;
                else { img.hidden = true; const notice = img.nextElementSibling; if (notice instanceof HTMLElement) notice.hidden = false; }
              }} />
            <p hidden className="p-4 text-sm">تعذّر عرض الصورة من المصدر داخل الشات.</p>
            <figcaption className="space-y-2 p-4 text-sm">
              {attrs.caption && <p>{attrs.caption}</p>}
              {attrs.date && <p>{attrs.date}</p>}
            </figcaption>
          </figure>
        );
        continue;
      }

      if (name === 'aifball-match-poster') {
        const posterQuery = attrs.query ? decodeURIComponent(attrs.query) : '';
        if (posterQuery) elements.push(<MatchPoster key={i} query={posterQuery} />);
        continue;
      }

      if (name === 'aifball-match-design') {
        const rows = (attrs.rows || '').split(';').slice(0, 60).flatMap((row) => {
          const [group, home, away, value, detail, homeLogo, awayLogo] = row.split('|').map(part => part.trim());
          return home && away ? [{ group, home, away, value, detail, homeLogo, awayLogo }] : [];
        });
        if (!rows.length) continue;
        const groups = new Map<string, typeof rows>();
        for (const row of rows) groups.set(row.group, [...(groups.get(row.group) || []), row]);
        const normalizeLeague = (value: string) => value.trim().toLowerCase().replace(/[أإآ]/g, 'ا');
        const logoLeague = ['ksa.1', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1'].find(code => {
          const item = COMPETITIONS[code];
          return item && [code, item.ar, item.en, ...item.aliases].some(label =>
            normalizeLeague(label) === normalizeLeague(attrs.competition || ''));
        });
        const logoId = logoLeague ? COMPETITIONS[logoLeague].fotmobId : undefined;
        const crest = (value: string | undefined, team: string) => {
          const manchesterTeams: Record<string, number> = {
            'مانشستر سيتي': 8456, 'manchester city': 8456,
            'مانشستر يونايتد': 10260, 'manchester united': 10260,
          };
          const id = manchesterTeams[team.trim().toLowerCase()];
          const url = id ? `https://images.fotmob.com/image_resources/logo/teamlogo/${id}.png` : safeUrl(value || '');
          return url?.startsWith('https://') ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className="mx-auto mb-1 h-9 w-9 object-contain" onError={event => { event.currentTarget.hidden = true; }} /> : null;
        };
        const heading = attrs.kind === 'results' ? 'نتائج المباريات' : attrs.kind === 'draw' ? 'قرعة البطولة' : attrs.kind === 'match' ? 'يوم المباراة' : 'جدول المباريات';
        elements.push(
          <section key={i} dir="rtl" aria-label={heading} style={{ fontFamily: "var(--font-thmanyah), sans-serif" }} className="my-4 overflow-hidden rounded-3xl border border-emerald-700 bg-gradient-to-br from-[#08140f] via-[#123b2c] to-black p-5 text-white sm:p-8">
            <div className="flex items-center gap-3 text-sm font-bold text-emerald-300">
              {logoId && <img src={`https://images.fotmob.com/image_resources/logo/leaguelogo/${logoId}.png`} alt="" className="h-10 w-10 rounded-md bg-white object-contain p-1" onError={event => { event.currentTarget.hidden = true; }} />}
              <span>{attrs.competition}</span>
            </div>
            <h3 className="my-3 text-3xl font-black sm:text-5xl">{heading}</h3>
            {attrs.subtitle && <p className="mb-4 text-sm text-amber-200">{attrs.subtitle}</p>}
            {[...groups.entries()].map(([group, matches]) => (
              <div key={group} className="mt-4">
                {group && <h4 className="mb-2 text-sm font-bold text-amber-200">{group}</h4>}
                <div className={matches.length > 1 ? "grid gap-2 sm:grid-cols-2" : "grid gap-2"}>
                  {matches.map((row, index) => (
                    <div key={index} className="rounded-xl border border-white/10 bg-black/55 p-3">
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center font-bold">
                        <span>{crest(row.homeLogo, row.home)}{row.home}</span>
                        <bdi className="rounded bg-emerald-950 px-2 py-1 text-emerald-200">{row.value || 'ضد'}</bdi>
                        <span>{crest(row.awayLogo, row.away)}{row.away}</span>
                      </div>
                      {row.detail && <p className="mt-2 text-center text-xs text-gray-200">{row.detail}</p>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="mt-5 border-t border-amber-300/50 pt-3 text-xs font-bold text-emerald-200">فوتبلاي</p>
          </section>
        );
        continue;
      }

      if (name === 'aifball-documentary') {
        const decoded = Object.fromEntries(Object.entries(attrs).map(([key, value]) => [key, value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')]));
        elements.push(<DocumentaryVideo key={i} attrs={decoded} />);
        continue;
      }

      if (name === 'aifball-summary') {
        elements.push(<MatchHighlightCard key={i} attrs={Object.fromEntries(Object.entries(attrs).map(([key, value]) => [key, value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')]))} isDark={isDark} />);
        continue;
      }

      elements.push(
        <p key={i} className="text-amber-500 text-xs">
          {lang === 'en'
            ? `Unsupported component: ${name}`
            : `هذا المكون غير مدعوم حاليًا: ${name}`}
        </p>
      );
      continue;
    }

    if (trimmed.startsWith('<aifball-')) continue;

    const image = trimmed.match(
      /^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/
    );

    if (image) {
      const url = safeUrl(image[2]);

      if (url) {
        elements.push(
          <div
            key={i}
            className={`my-4 rounded-2xl overflow-hidden border p-2 ${
              isDark ? 'border-white/10' : 'border-gray-200'
            }`}
          >
            <img
              src={url}
              alt={image[1] || (defaultLanguage === 'en' ? 'Football image' : 'صورة رياضية')}
              className="w-full h-auto rounded-xl object-contain max-h-[28rem]"
            />
          </div>
        );
      }
      continue;
    }

    if (/^#{1,3}\s/.test(trimmed)) {
      const depth = trimmed.match(/^#+/)![0].length;
      const heading = trimmed.replace(/^#{1,3}\s+/, '');

      elements.push(
        <div
          key={i}
          className={`${
            depth === 1 ? 'text-xl' : depth === 2 ? 'text-lg' : 'text-base'
          } font-extrabold mt-4 mb-2 ${
            isDark ? 'text-emerald-400' : 'text-emerald-700'
          }`}
        >
          <InlineText value={heading} isDark={isDark} />
        </div>
      );
      continue;
    }

    if (/^([-*+]\s+|\d+\.\s+)/.test(trimmed)) {
      const bullet = trimmed.match(/^\d+\./)?.[0] || '•';

      elements.push(
        <div
          key={i}
          className={`flex items-start gap-2 my-1.5 ${
            defaultLanguage === 'en'
              ? 'pl-2 border-l-2'
              : 'pr-2 border-r-2'
          } border-emerald-500/40`}
        >
          <span className="text-emerald-500 font-bold">{bullet}</span>
          <span className="flex-1">
            <InlineText
              value={trimmed.replace(/^([-*+]\s+|\d+\.\s+)/, '')}
              isDark={isDark}
            />
          </span>
        </div>
      );
      continue;
    }

    if (
      /^(❓\s*|هل تريد|هل ترغب|هل تود)/.test(trimmed) &&
      onSuggestionClick
    ) {
      const question = trimmed.replace(/^❓\s*/, '');

      elements.push(
        <button
          key={i}
          type="button"
          onClick={() => onSuggestionClick(question)}
          className="my-2 px-3 py-2 rounded-xl border border-emerald-500/30 text-emerald-500 text-xs font-bold hover:bg-emerald-500/10"
        >
          {question}
        </button>
      );
      continue;
    }

    // Promote only explicitly supplied, short numeric facts into compact cards.
    // Never synthesize statistics or change the model's numbers.
    const stat = trimmed.match(/^(?:[-•]\s*)?([^:：|]{2,26})\s*[:：]\s*(\d[\d,.٬٫]*\s*(?:%|٪|دقيقة|مباراة|هدف|تمريرة حاسمة)?)\s*$/);
    if (stat && !isStreaming) {
      elements.push(
        <div key={i} className={`inline-flex items-center justify-between gap-4 rounded-xl border px-3 py-2 my-1 mx-1 min-w-[135px] max-w-full align-top ${isDark ? 'bg-[#242625] border-white/10' : 'bg-gray-100 border-gray-200'}`}>
          <span className="text-xs text-gray-500 dark:text-gray-400"><InlineText value={stat[1].trim()} isDark={isDark} /></span>
          <strong dir="auto" className={`text-base font-extrabold tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat[2].trim()}</strong>
        </div>
      );
      continue;
    }

    elements.push(
      <p
        key={i}
        className={`my-1.5 leading-relaxed text-sm sm:text-[15px] ${
          isDark ? 'text-gray-300' : 'text-black'
        }`}
      >
        <InlineText value={trimmed} isDark={isDark} />
      </p>
    );
  }

  if (imageUrls.size && !/<aifball-player\b/i.test(text)) {
    elements.push(
      <div key="chat-images" className="my-4 space-y-3">
        {Array.from(imageUrls).map((url) => (
          <ChatImageCard key={url} url={url} isDark={isDark} />
        ))}
      </div>
    );
  }

  if (!isStreaming && imageUrls.size === 0 && shouldFetchAutomaticImage(userQuery || '', text)) {
    elements.push(<AutoChatImage key="auto-player-image" query={userQuery || ''} isDark={isDark} />);
  }

  if (youtubeIds.size) {
    const matchLabels = lines
      .map((line) => line.trim().replace(/^#+\s*/, '').replace(/^\*\*|\*\*$/g, ''))
      .filter((line) =>
        /\d{1,2}\s*[-–]\s*\d{1,2}/.test(line) &&
        !/^(?:النتيجة|score)\s*:/i.test(line)
      );
    const videoBlock = (
      <div key="videos" className="mt-6 pt-4 border-t border-emerald-500/20">
        <h4 className="font-bold text-emerald-500 mb-3">
          {defaultLanguage === 'en' ? '🎥 Match videos' : '🎥 مقاطع المباريات'}
        </h4>
        {Array.from(youtubeIds).map((id, index) => {
          const matchLabel = matchLabels.length === youtubeIds.size ? matchLabels[index] : '';
          return (
            <div key={id}>
              {matchLabel && <p className="mb-2 text-sm font-bold">{matchLabel}</p>}
              <ChatVideoCard
                url={`https://www.youtube.com/watch?v=${id}`}
                title={matchLabel || (defaultLanguage === 'en' ? 'Match highlights' : 'ملخص المباراة')}
                isDark={isDark}
              />
            </div>
          );
        })}
      </div>
    );
    if (summaryMode === 'date') elements.unshift(videoBlock);
    else elements.push(videoBlock);
  }

  return elements;
}

const homeTopics = [
  ['تحليل', 'وش يعني xG وكيف ينحسب؟', 'Analysis', 'How is xG calculated?'],
  ['الكرة السعودية', 'من لعب للهلال والاتحاد والشباب؟', 'Saudi football', 'Who played for Hilal, Ittihad and Shabab?'],
  ['تاريخ', 'وش قصة ديربي الرور؟', 'History', 'How did the Ruhr derby start?'],
  ['تكتيك', 'كيف تكسر الضغط العالي؟', 'Tactics', 'How do you beat a high press?'],
  ['أساطير', 'وش قصة بوبي تشارلتون؟', 'Legends', 'Who was Bobby Charlton?'],
  ['إحصائيات', 'وش الفرق بين xG وxA؟', 'Stats', 'How do xG and xA differ?'],
  ['تشكيلات', 'وش تشكيلة دورتموند عام ١٩٩٥؟', 'Squads', 'Dortmund’s squad in 1995?'],
  ['فانتازي', 'كيف أختار كابتن الجولة؟', 'Fantasy', 'How do I pick a captain?'],
] as const;

function HomeQuestions({ language, dark, disabled, onAsk }: {
  language: Language; dark: boolean; disabled: boolean; onAsk: (question: string) => void;
}) {
  const ar = language === 'ar';
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const pages = Array.from({ length: Math.ceil(homeTopics.length / 2) }, (_, i) => i);

  return (
    <section dir={ar ? 'rtl' : 'ltr'} aria-label={ar ? 'أسئلة مقترحة' : 'Suggested questions'} className="mx-auto w-full max-w-lg pt-4">
      <div ref={track}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth motion-reduce:scroll-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={({ currentTarget: el }) => {
          if (el.clientWidth) setPage(Math.min(pages.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
        }}>
        {pages.map(index => (
          <div key={index} className="grid w-full shrink-0 snap-start snap-always grid-cols-2 gap-2.5 px-0.5">
            {homeTopics.slice(index * 2, index * 2 + 2).map(([tag, question, enTag, enQuestion]) => (
              <button type="button" key={tag} disabled={disabled} onClick={() => onAsk(ar ? question : enQuestion)}
                className={`flex min-h-24 flex-col gap-1 rounded-2xl border p-3 text-start transition-colors focus-visible:-outline-offset-2 focus-visible:outline-emerald-500 ${dark ? 'border-emerald-300/20 bg-emerald-900/40 text-white hover:bg-emerald-900' : 'border-emerald-100 bg-emerald-50/60 text-emerald-950 hover:bg-emerald-100'}`}>
                <span className={`flex w-full items-center justify-between text-xs font-bold ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {ar ? tag : enTag}<span aria-hidden="true">{ar ? '↖' : '↗'}</span>
                </span>
                <span className="text-sm font-bold leading-6">{ar ? question : enQuestion}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className={`flex justify-center ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
        {pages.map(index => (
          <button type="button" key={index} aria-current={index === page ? 'true' : undefined}
            aria-label={ar ? `مجموعة الأسئلة ${(index + 1).toLocaleString('ar-EG')}` : `Question group ${index + 1}`}
            className="grid h-10 w-7 place-items-center"
            onClick={() => {
              const el = track.current;
              if (el) el.scrollTo({ left: (ar ? -1 : 1) * index * el.clientWidth });
            }}>
            <span className={`h-1.5 rounded-full bg-current ${index === page ? 'w-5' : 'w-1.5 opacity-30'}`} />
          </button>
        ))}
      </div>
    </section>
  );
}

export default function FootPlayChat() {
  const { user, isLoaded: authLoaded } = useUser();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [directHighlightLoading, setDirectHighlightLoading] = useState(false);
  const [replyStage, setReplyStage] = useState<ReplyPhase>('start');
  const [chatNotice, setChatNotice] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [currentSessionId, setCurrentSessionId] = useState('');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [themePreference, setThemePreference] = useState<ThemePreference>('system');
  const [showLiveScores, setShowLiveScores] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>('ar');
  const t = (ar: string, en: string) => language === 'en' ? en : ar;
  const lastMessage = messages[messages.length-1];
  const suggestionsEn = answerLocale(lastMessage?.clubQuery ?? lastMessage?.userQuery ?? '',language)==='en';
  const lastClubQuery = lastMessage?.role === 'assistant' ? lastMessage.clubQuery ?? lastMessage.userQuery : undefined;
  const sportChips = !loading && lastMessage?.role === 'assistant' && !/<aifball-/i.test(lastMessage.content)
    ? sportQuestions(sportContext(lastMessage.askTopic ?? lastMessage.userQuery ?? '')?.[1], suggestionsEn, lastMessage.askTopic ?? lastMessage.userQuery) : undefined;
  const careerChips = !loading && lastMessage?.role === 'assistant'
    ? careerQuestions(lastMessage.userQuery || '', lastMessage.content, suggestionsEn) : undefined;
  const tableChips = !loading && lastMessage?.role === 'assistant' ? tableQuestions(lastMessage.content, suggestionsEn) : undefined;
  const resultChips = lastMessage?.resultFixture && !suggestionsEn
    ? ['من سجل؟','إحصائيات المباراة','متى كانت المباراة؟','كم انتهت؟'].filter(q=>resultDetail(q)!==resultDetail(lastMessage.userQuery || '')).slice(0,3)
    : undefined;
  const teamChips = React.useMemo(() => lastClubQuery ? clubQuestions(lastClubQuery, suggestionsEn) : undefined, [lastClubQuery, suggestionsEn]);
  const suggestion = (ar:string,en:string) => suggestionsEn ? en : ar;
  useEffect(() => {
    try {
      if (localStorage.getItem(appLanguageKey) === 'en') setLanguage('en');
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'en' ? 'ltr' : 'rtl';
  }, [language]);

  function changeLanguage(next: AppLanguage) {
    setLanguage(next);
    try { localStorage.setItem(appLanguageKey, next); } catch {}
  }

  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [showHighlightsPicker, setShowHighlightsPicker] = useState(false);
  // Render the logo in the initial HTML, before client JavaScript is ready.
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem('aifball-intro') === '1';
      sessionStorage.setItem('aifball-intro', '1');
    } catch {
      // A blocked storage API must never prevent entry.
    }
    if (reducedMotion || seen) {
      setIntro(false);
      return;
    }
    // Count from navigation, so hydration does not add another full intro.
    const timer = window.setTimeout(() => setIntro(false), Math.max(0, 1200 - performance.now()));
    return () => window.clearTimeout(timer);
  }, []);
  const [showStandings, setShowStandings] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const followTail = useRef(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sessionsRef = useRef<ChatSession[]>([]);
  // Controllers belong to their chats. Changing views only detaches the UI.
  const streams = useRef(new Map<string, {
    controller: AbortController; owner: string | null; checkpoint: () => void;
  }>());
  const streamKey = 'aifball-current-stream';
  const activeRequest = useRef<AbortController | null>(null);
  const activeRequestSession = useRef<string | null>(null);
  // A server job survives iOS suspension; its identifier survives a full reload.
  const durableJobRef = useRef<PendingChatJob | null>(null);
  const jobOwnerRef = useRef(user?.id);
  jobOwnerRef.current = user?.id;
  const DURABLE_JOB_KEY = 'aifball-active-durable-job';
  const pollDurableJob = useCallback(async (jobId: string, sessionId: string, ownerId: string, signal: AbortSignal) => {
    const began = performance.now();
    let snapshot: Message[] | undefined;
    const result = await pollVisibleChatJob(jobId, { signal, onUpdate(job) {
      if (signal.aborted || jobOwnerRef.current !== ownerId) return;
      const stored = sessionsRef.current.find(item => item.id === sessionId);
      if (!stored) return;
      const msgs = [...stored.messages];
      if (!msgs.length || msgs[msgs.length - 1].role !== 'assistant') return;
      // A queued or empty update after reconnect must not erase a partial answer.
      if (!job.answer && job.status !== 'failed' && msgs[msgs.length - 1].content.trim()) return;
      const savedCard = msgs[msgs.length - 1].content.match(/^<aifball-player\b[^>]*\/?\s*>/i)?.[0];
      const accumulated = createChatAnswer();
      if (savedCard) accumulated.apply({ event: 'aifball_player_seed', answer: savedCard });
      const content = job.answer ? accumulated.apply({ event: 'message_replace', answer: job.answer }) : undefined;
      msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], content: content ||
        (job.status === 'failed' ? (savedCard ? savedCard + '\n\n' : '') + 'تعذر إكمال البحث.' : savedCard || 'جاري البحث…') };
      if (job.status === 'completed' && content) {
        msgs[msgs.length-1].thinkingTime=Math.floor((performance.now()-began)/1000);
        snapshot=msgs;
      }
      const entry = { ...stored, messages: msgs, conversationId: job.conversation_id || stored.conversationId, updatedAt: new Date().toISOString() };
      sessionsRef.current = [entry, ...sessionsRef.current.filter(item => item.id !== sessionId)];
      setSessions([...sessionsRef.current]);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionsRef.current)); } catch {}
      if (activeRequestSession.current === sessionId) {
        if (!snapshot) setMessages(msgs);
        setConversationId(entry.conversationId);
      }
    } });
    if (signal.aborted || jobOwnerRef.current !== ownerId || activeRequest.current?.signal !== signal) return;
    if (result==='completed' && snapshot && activeRequestSession.current===sessionId) {
      const complete:Message[]=snapshot;
      const last=complete[complete.length-1];
      const target=visibleAnswer(last.content,last.userQuery);
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const started=performance.now();
      let shown='';
      while(!signal.aborted && activeRequest.current?.signal===signal && activeRequestSession.current===sessionId && jobOwnerRef.current===ownerId) {
        shown=nextReplyFrame(shown,target,reduced || document.hidden || performance.now()-started>1050);
        if(shown===target){setMessages(complete);break;}
        setMessages([...complete.slice(0,-1),{...last,content:shown}]);
        await new Promise<void>(resolve=>window.setTimeout(resolve,45));
      }
      if(signal.aborted || activeRequest.current?.signal!==signal || jobOwnerRef.current!==ownerId)return;
    }
    if (result === 'aborted') {
      if (activeRequestSession.current === sessionId && activeRequest.current?.signal === signal) {
        activeRequestSession.current = null; setLoading(false);
      }
      return;
    }
    if (result === 'completed' || result === 'failed' || result === 'missing') {
      try {
        const current = pendingChatJob(JSON.parse(localStorage.getItem(DURABLE_JOB_KEY) || 'null'), ownerId);
        if (current?.jobId === jobId) localStorage.removeItem(DURABLE_JOB_KEY);
      } catch {}
      durableJobRef.current = null;
    }
    if (activeRequestSession.current === sessionId) {
      activeRequestSession.current = null;
      setLoading(false);
      const notices = {
        failed: 'تعذر إكمال البحث بالخلفية. يمكنك إعادة المحاولة.',
        missing: 'لم يعد البحث المحفوظ متاحًا لهذا الحساب. يمكنك إعادة إرسال السؤال.',
        unauthenticated: 'سجّل الدخول إلى الحساب نفسه لاستكمال البحث المحفوظ.',
        unavailable: 'تعذر استرجاع البحث الآن. احتفظنا بمعرّفه للمحاولة عند عودتك.',
        paused: 'البحث لم يكتمل بعد. احتفظنا بمعرّفه ويمكن استعادته عند عودتك.',
      };
      if (result !== 'completed') setChatNotice(notices[result]);
    }
  }, []);

  useEffect(() => {
    if (!authLoaded) return;
    if (durableJobRef.current && durableJobRef.current.ownerId !== user?.id) {
      activeRequest.current?.abort();
      activeRequest.current = null;
      activeRequestSession.current = null;
      durableJobRef.current = null;
      setLoading(false);
    }
    let resumed: AbortController | null = null;
    const resume = () => {
      if (document.hidden || (activeRequest.current && !activeRequest.current.signal.aborted)) return;
      let saved: PendingChatJob | null = null;
      try { saved = pendingChatJob(JSON.parse(localStorage.getItem(DURABLE_JOB_KEY) || 'null'), user?.id); } catch {}
      if (!saved?.jobId || !saved?.sessionId) return;
      if (!user?.id) { setChatNotice('سجّل الدخول لاستكمال البحث المحفوظ.'); return; }
      durableJobRef.current = saved;
      const controller = new AbortController();
      resumed = controller;
      activeRequest.current = controller;
      let session = sessionsRef.current.find(item => item.id === saved!.sessionId);
      if (!session) {
        try {
          const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
          if (Array.isArray(stored)) session = stored.find((item: ChatSession) => item.id === saved!.sessionId && Array.isArray(item.messages));
        } catch {}
      }
      if (session) {
        // Hydration may not have populated the ref when Clerk becomes ready.
        if (!sessionsRef.current.some(item => item.id === session!.id)) {
          sessionsRef.current = [session, ...sessionsRef.current];
          setSessions([...sessionsRef.current]);
        }
        activeRequestSession.current = saved.sessionId;
        setCurrentSessionId(saved.sessionId);
        setConversationId(session.conversationId);
        setMessages(session.messages);
        setLoading(true);
      }
      // Resume GET polling of the existing job; never resubmit the question.
      void pollDurableJob(saved.jobId, saved.sessionId, saved.ownerId, controller.signal).finally(() => {
        if (activeRequest.current === controller) activeRequest.current = null;
      });
    };
    resume();
    window.addEventListener('pageshow', resume);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.removeEventListener('pageshow', resume);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
      resumed?.abort();
    };
  }, [pollDurableJob, authLoaded, user?.id]);


  const requestDirectHighlight = async (match: {home:string;away:string;date:string;competition:string;display:string;status:'final'|'live'|'scheduled'}) => {
    if (loading) return;
    const id = currentSessionId || `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    if (!currentSessionId) setCurrentSessionId(id);
    const userMsg: Message = { role:'user', content:match.display, userQuery:match.display };
    const pre: Message[] = [...messages,userMsg];
    const unavailable = language==='ar'?'لم أجد حتى الآن ملخص فيديو موثقًا لهذه المباراة من القنوات المعتمدة.':'No verified official highlights found yet for this fixture.';
    if (match.status!=='final') {
      const result: Message[] = [...pre,{role:'assistant',content: language==='ar'?'المباراة لم تنتهِ بعد. اطلب الملخص بعد صافرة النهاية ونشر الفيديو.':'The match is not finished yet. Check again after full time and publication.'}];
      setMessages(result);saveSession(id,conversationId,result);return;
    }
    setMessages([...pre,{role:'assistant',content:language==='ar'?'جارٍ البحث عن الملخص…':'Finding the match highlights…'}]);
    setLoading(true);
    setDirectHighlightLoading(true);
    const controller=new AbortController();
    activeRequest.current=controller;
    activeRequestSession.current=id;
    const timer=window.setTimeout(()=>controller.abort(),32000);
    try {
      const response=await fetch('/api/highlights/find',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({home:match.home,away:match.away,date:match.date,competition:match.competition}),
        signal:controller.signal
      });
      const payload=await response.json() as {status?:string;video?:{url:string;title?:string;channel?:string;canEmbed?:boolean;requiresLogin?:boolean}};
      if(activeRequestSession.current!==id) return;
      const found=response.ok && payload.status==='found' && payload.video && /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(payload.video.url);
      const assistant:Message=found
        ? {role:'assistant',content:language==='ar'?'🎬 '+(payload.video?.title||'ملخص المباراة'):'🎬 '+(payload.video?.title||'Match highlights'),highlightVideo:payload.video,highlightFixture:summaryFixture(match)}
        : {role:'assistant',content:unavailable};
      const result:Message[]=[...pre,assistant];
      setMessages(result);saveSession(id,conversationId,result);
    }catch{
      if(activeRequestSession.current!==id)return;
      const result:Message[]=[...pre,{role:'assistant',content:language==='ar'?'تعذّر الاتصال بمحرك الفيديو حاليًا. جرّب البحث مجددًا.':'Highlight search is temporarily unavailable. Please retry.'}];
      setMessages(result);saveSession(id,conversationId,result);
    }finally{
      window.clearTimeout(timer);
      if(activeRequestSession.current===id) {setLoading(false);setDirectHighlightLoading(false);activeRequestSession.current=null;activeRequest.current=null;}
    }
  };

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const stored = localStorage.getItem(THEME_KEY);
    const preference: ThemePreference = stored === 'light' || stored === 'dark' ? stored : 'system';
    setThemePreference(preference);
    setIsDarkMode(preference === 'system' ? media.matches : preference === 'dark');
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved)) {
          sessionsRef.current = saved;
          setSessions(saved);
        }
      }
    } catch {
      // تجاهل سجل غير صالح.
    }
  }, []);

  useEffect(() => {
    if (!loading) setReplyStage('start');
  }, [loading]);

  useEffect(() => {
    if (followTail.current) messagesEndRef.current?.scrollIntoView({ behavior: loading ? 'instant' : 'smooth' });
  }, [messages, loading]);

  useEffect(
    () => () => {
      for (const stream of Array.from(streams.current.values())) {
        stream.checkpoint();
        stream.controller.abort();
      }
      streams.current.clear();
      activeRequest.current?.abort();
    },
    []
  );

  const saveSession = useCallback(
    (id: string, conv: string, msgs: Message[]) => {
      const title =
        msgs.find((message) => message.role === 'user')?.content.slice(0, 30) ||
        'محادثة جديدة';

      const entry: ChatSession = {
        id,
        title: title + (title.length >= 30 ? '...' : ''),
        conversationId: conv,
        messages: msgs,
        updatedAt: new Date().toISOString(),
      };

      const next = [
        entry,
        ...sessionsRef.current.filter((session) => session.id !== id),
      ];

      sessionsRef.current = next;
      setSessions(next);

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // امتلاء مساحة التخزين.
      }
    },
    []
  );

  const resumeLive = useCallback(async (id:string,conv:string,msgs:Message[])=>{
    const last=msgs.at(-1);
    if(!last?.liveRead || !last.userQuery || last.role!=='assistant')return;
    const controller=new AbortController();
    activeRequest.current=controller;
    activeRequestSession.current=id;
    const owner=jobOwnerRef.current;
    setLoading(true);
    setChatNotice('');
    try { sessionStorage.setItem(LIVE_KEY,id); } catch {}
    let content:string|undefined;
    if(canResumeLive(last.liveRead,owner)){
      try { content=await liveRead(last.userQuery,controller.signal); } catch {}
    }
    if(controller.signal.aborted||activeRequest.current!==controller)return;
    activeRequest.current=null;
    activeRequestSession.current=null;
    setLoading(false);
    if(owner!==jobOwnerRef.current)return;
    // Navigating away can reject both reads before WebKit fires pagehide.
    // Preserve one recovery on reload or history reopen even in this case.
    const recovery = !content && !last.liveRead.recovered && canResumeLive(last.liveRead,owner)
      ? {...last.liveRead,recovered:true} : undefined;
    if(!recovery) {
      try { sessionStorage.removeItem(LIVE_KEY); } catch {}
    }
    const reply:Message={...last,liveRead:recovery,requestFailed:!content,
      content:content||'تعذّر تحديث إحصائيات المباراة. اضغط إعادة المحاولة.'};
    const result=[...msgs.slice(0,-1),reply];
    setMessages(result);
    saveSession(id,conv,result);
  },[saveSession]);

  useEffect(()=>{
    if(activeRequest.current&&!activeRequest.current.signal.aborted)return;
    let id:string|null=null;
    try { id=sessionStorage.getItem(LIVE_KEY); } catch {}
    if(!id)return;
    const saved=sessionsRef.current.find(s=>s.id===id);
    const pending=saved?.messages?.at(-1)?.liveRead;
    if(!saved||!pending||(!authLoaded && pending.owner!==null)||pending.owner!==(user?.id??null))return;
    setCurrentSessionId(saved.id);
    setConversationId(saved.conversationId);
    const restored=saved.messages.map((m,i)=>i===saved.messages.length-1
      ? {...m,content:'جاري البحث…',requestFailed:false} : m);
    setMessages(restored);
    void resumeLive(saved.id,saved.conversationId,restored);
  },[authLoaded,user?.id,resumeLive]);

  // A lost direct POST cannot be replayed safely. Restore its last text,
  // mark it incomplete and let the user decide whether to submit again.
  const interrupted = useCallback((msgs: Message[]) => {
    const last = msgs.at(-1);
    if (!last || last.streamOwner === undefined) return msgs;
    if (last.requestFailed) return [...msgs.slice(0,-1), {...last,streamOwner:undefined}];
    const note = language === 'en' ? 'Reply interrupted. Retry to request a new answer.'
      : 'توقّف الرد قبل اكتماله. تقدر تعيد المحاولة.';
    return [...msgs.slice(0,-1), {...last, streamOwner: undefined, requestFailed: true,
      content: [last.content, note].filter(Boolean).join('\n\n')}];
  }, [language]);

  useEffect(() => {
    if (authLoaded) for (const [id, stream] of Array.from(streams.current)) {
      if (stream.owner === (user?.id ?? null)) continue;
      streams.current.delete(id);
      stream.controller.abort();
      if (activeRequest.current === stream.controller) {
        activeRequest.current = null;
        activeRequestSession.current = null;
        setLoading(false);
        setMessages([]);
        setCurrentSessionId('');
        setConversationId('');
      }
    }
    if (activeRequest.current && !activeRequest.current.signal.aborted) return;
    let id: string | null = null;
    try { id = sessionStorage.getItem(streamKey); } catch {}
    if (!id || streams.current.has(id)) return;
    const saved = sessionsRef.current.find(item => item.id === id);
    const owner = saved?.messages?.at(-1)?.streamOwner;
    if (!saved || (!authLoaded && owner !== null) || owner !== (user?.id ?? null)) return;
    const restored = interrupted(saved.messages);
    setCurrentSessionId(id);
    setConversationId(saved.conversationId);
    setMessages(restored);
    saveSession(id, saved.conversationId, restored);
    try { sessionStorage.removeItem(streamKey); } catch {}
  }, [authLoaded, user?.id, interrupted, saveSession]);

  const leaveChat = () => {
    const running = streams.current.get(activeRequestSession.current || '');
    if (running && running.controller === activeRequest.current) running.checkpoint();
    else activeRequest.current?.abort();
    activeRequest.current = null;
    activeRequestSession.current = null;
    try { sessionStorage.removeItem(streamKey); } catch {}
  };

  const startNewChat = () => {
    try { sessionStorage.removeItem(LIVE_KEY); } catch {}
    leaveChat();

    setLoading(false);
    setMessages([]);
    setConversationId('');
    setCurrentSessionId('');
    setInput('');

    setAttachedFiles((previous) => {
      previous.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });

    setSidebarOpen(false);
  };

  const handleVoiceSearch = () => {
    const browserWindow = window as Window & {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };

    const Recognition =
      browserWindow.SpeechRecognition ||
      browserWindow.webkitSpeechRecognition;

    if (!Recognition) {
      alert('متصفحك لا يدعم البحث الصوتي.');
      return;
    }

    if (isListening) return;

    const recognition = new Recognition();
    recognition.lang = t('ar-SA', 'en-US');
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      setInput((previous) =>
        `${previous} ${event.results[0][0].transcript}`.trim()
      );
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []).filter(
      (file) => file.type.startsWith('image/')
    );

    setAttachedFiles((previous) => [
      ...previous,
      ...files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    ]);

    event.target.value = '';
  };

  const requestTypedHighlight = async (query: string) => {
    if (loading) return;
    const id=currentSessionId || `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    if(!currentSessionId)setCurrentSessionId(id);
    const previous:Message[]=[...messages,{role:'user',content:query,userQuery:query}];
    setInput('');
    setAttachedFiles([]);
    setMessages([...previous,{role:'assistant',content:t('جارٍ البحث عن فيديو الملخص…','Finding the highlight video…')}]);
    setLoading(true);
    setDirectHighlightLoading(true);
    const controller=new AbortController();
    activeRequest.current=controller;
    activeRequestSession.current=id;
    const timeout=window.setTimeout(()=>controller.abort(),41000);
    try {
      const response=await fetch('/api/highlights/typed',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query}),signal:controller.signal});
      const result=await response.json() as {status:string;video?:{url:string;title?:string;channel?:string;canEmbed?:boolean};fixture?:SummaryFixture};
      if(activeRequestSession.current!==id)return;
      const valid=result.status==='found'&&result.video&&/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(result.video.url);
      const message:Message=valid
        ?{role:'assistant',content:'🎬 '+(result.video?.title||t('ملخص المباراة','Match highlights')),highlightVideo:result.video,highlightFixture:summaryFixture(result.fixture)}
        :{role:'assistant',content:result.status==='fixture_not_found'
          ?t('ما قدرت أحدد المباراة الحديثة من النتائج المؤكدة. حدد التاريخ أو البطولة للبحث بدقة.','Could not identify a recent confirmed fixture. Specify the date or competition.')
          :result.fixture?.date
            ?t('آخر مواجهة مؤكدة كانت بتاريخ '+result.fixture.date+' ضمن '+result.fixture.competition+'، لكن لم أجد فيديو موثقًا قابلًا للعرض حاليًا.','Latest confirmed meeting: '+result.fixture.date+' ('+result.fixture.competition+'). No verified playable highlight was found.')
            :t('لم أعثر على فيديو موثّق لهذه المباراة من القنوات المعتمدة حاليًا.','No verified video found for this match on approved channels yet.')};
      const complete=[...previous,message];
      setMessages(complete);saveSession(id,conversationId,complete);
    }catch{
      if(activeRequestSession.current!==id)return;
      const complete:Message[]=[...previous,{role:'assistant',content:t('تعذّر البحث عن الفيديو حاليًا. حاول مجددًا.','Video search is temporarily unavailable.')}];
      setMessages(complete);saveSession(id,conversationId,complete);
    }finally{
      window.clearTimeout(timeout);
      if(activeRequestSession.current===id){setLoading(false);setDirectHighlightLoading(false);activeRequest.current=null;activeRequestSession.current=null;}
    }
  };

  const stopGeneration = () => {
    const controller = activeRequest.current;
    if (!controller) return;
    const sessionId = activeRequestSession.current;
    if (sessionId) streams.current.delete(sessionId);
    try { sessionStorage.removeItem(streamKey); } catch {}
    activeRequest.current = null;
    activeRequestSession.current = null;
    durableJobRef.current = null;
    try { localStorage.removeItem(DURABLE_JOB_KEY); } catch {}
    try { sessionStorage.removeItem(LIVE_KEY); } catch {}
    controller.abort();
    setLoading(false);
    setDirectHighlightLoading(false);
    setChatNotice('');
    const stopped = messages.map((message, index) =>
      index === messages.length - 1 && message.role === 'assistant' &&
      (!message.content.trim() || message.content === 'جاري البحث…')
        ? { ...message, streamOwner: undefined, liveRead: undefined, content: t('تم إيقاف التوليد.', 'Generation stopped.') }
        : index === messages.length - 1 ? {...message,streamOwner:undefined} : message);
    setMessages(stopped);
    if (sessionId) saveSession(sessionId, conversationId, stopped);
  };

  const sendMessage = async (textToSend?: string, retryLast = false) => {
    const query = (textToSend ?? input).trim();

    if ((!query && attachedFiles.length === 0) || loading) return;
    try { sessionStorage.removeItem(streamKey); } catch {}
    // Treat a named-match highlight as a VIDEO request, not a 60-second
    // narrative match report. Leave daily/league highlight requests unchanged.
    const namedHighlights=/ملخص|هايلايت|highlights?/i.test(query) &&
      !/ملخصات|مباريات اليوم|مباريات أمس|ملخصات امس|ملخصات أمس|أبرز المباريات|ابرز المباريات|today.s highlights|yesterday.s highlights|highlights of (?:today|yesterday)/i.test(query);
    if(namedHighlights && attachedFiles.length===0){void requestTypedHighlight(query);return;}

    const id =
      currentSessionId ||
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (!currentSessionId) setCurrentSessionId(id);

    const files = [...attachedFiles];
    const imageUrls = files.map((file) => file.url);

    const userMsg: Message = {
      role: 'user',
      content: query,
      userQuery: query,
      imageUrls,
    };

    const previousAnswer = messages[messages.length - 1];
    const previousText = files.length === 0 && previousAnswer?.role === 'assistant' ? previousAnswer.content : '';
    const priorTopic = previousText && (statisticalTurn(query) && /^<aifball-standings /.test(previousText) || !/<aifball-(?!player)|انقطع الاتصال|توقف الاتصال|تعذّر الاتصال|connection ended|failed to connect/i.test(previousText))
      ? previousAnswer.askTopic ?? previousAnswer.clubQuery ?? previousAnswer.userQuery ?? '' : '';
    const responseLanguage = answerLocale(query, language);
    const liveStats = !files.length && !!liveStatsTeams(query);
    const pinned = responseLanguage === 'ar' && previousText && !files.length && resultDetail(query)
      ? summaryFixture(previousAnswer?.resultFixture) : undefined;
    const fixture = !pinned && responseLanguage === 'ar' ? statsFollowup(query, previousText, previousAnswer?.role === 'assistant' && previousAnswer.highlightVideo ? previousAnswer.highlightFixture : undefined) : undefined;
    followTail.current = true;
    const base = retryLast && previousAnswer?.role === "assistant" && messages.at(-2)?.content === query ? messages.slice(0,-1) : [...messages, userMsg];

    setInput('');
    setAttachedFiles([]);

    if (fixture === 'multiple') {
      const content = 'عرضت لك أكثر من مباراة. اكتب اسمَي الفريقين اللي تبي إحصائيات مباراتهم.';
      const result: Message[] = [...base, { role: 'assistant', content, userQuery: query }];
      setMessages(result);
      saveSession(id, conversationId, result);
      return;
    }
    const careerQuery = previousText && !fixture && previousAnswer?.role === 'assistant' && !analysisModeForQuery(query, previousText)
      ? careerFollowup(query, previousAnswer.userQuery || '', previousText) : undefined;
    // Reviewed finals, definitions and their bounded follow-ups need no network round trip.
    // Never substitute a static answer for an attachment, match or analysis.
    if (!pinned && !liveStats && !fixture && !files.length && !analysisModeForQuery(query, previousText)) {
      const locale = responseLanguage;
      const calculation = mathTurn(query, priorTopic, previousText, locale);
      const content = instantMath(query, locale) ?? calculation?.answer
        ?? previousReferences(query, previousText, locale) ?? careerExample(careerQuery ?? query, locale) ?? finalAnswer(query, locale, previousText) ?? quickContinuation(query, previousText, locale) ?? quickExplanation(query, locale);
      if (content) {
        const result: Message[] = [...base, { role: 'assistant', content, userQuery: careerQuery ?? query, askTopic: calculation?.question ?? careerQuery ?? nextTopic(query,followupTopic(query, priorTopic)) }];
        setMessages(result);
        saveSession(id, conversationId, result);
        return;
      }
    }
    const clubChat = !pinned && !liveStats && !files.length && !fixture && responseLanguage==='ar' && !analysisModeForQuery(query,previousText) && !sportContext(query);
    const priorClub = previousText && !/<aifball-(?!documentary)/i.test(previousText) ? lastClubQuery || '' : '';
    const resultTurn = clubChat ? resultScope(query,priorClub,requestedTeam) : undefined;
    const world = clubChat && !resultTurn ? worldTurn(query, priorClub) : undefined;
    const detail = clubChat && !world ? clubDetail(query,priorClub) : undefined;
    const fan = clubChat && !world && !detail ? fanTurn(query,priorClub) : undefined;
    const era = clubChat && !world && !detail && !fan ? archiveTurn(query,priorClub) : undefined;
    const clubQuery = pinned ? priorClub : resultTurn?.query ?? era?.query ?? world?.query ?? detail?.query ?? fan?.query ?? (previousText && !fixture && !/<aifball-/i.test(previousText) && !analysisModeForQuery(query, previousText)
      ? clubFollowup(query, lastClubQuery || '') : undefined);
    const storyRequest = clubChat && /قص[ةهص]|قصته|حكاي|سالف|سوالف/.test(query);
    const instant = !storyRequest && !resultTurn && clubChat && !world && !detail && !era
      ? (fan ? clubHistoryAnswer(fan.club.name, fan.kind, fan.query.endsWith(' مع المصادر')) : riyadhDateAnswer(query))
      : undefined;
    if (instant) {
      const result: Message[] = [...base, { role:'assistant', content:instant, userQuery:query, clubQuery }];
      setMessages(result);
      saveSession(id, conversationId, result);
      return;
    }
    const scopedQuestion = pinned || storyRequest ? query : resultTurn ? resultTurn.query : liveStats ? query : fixture ? statsQuestion(fixture)
      : era?.query ?? careerQuery ?? (!analysisModeForQuery(query,previousText) ? finalResearchQuery(query, previousText, answerLocale(query, language)) : undefined)
        ?? rankingFollowup(query,previousText) ?? definitionFollowup(query,previousText)
        ?? (world || detail ? clubQuery : tableFollowup(query, previousText) ?? clubQuery)
        ?? (responseLanguage === 'ar' && previousText ? leagueFollowup(query, previousText) : query);

    const normalized = query
      .toLowerCase()
      .replace(/[.,\/#!$%^&*;:{}=_`~()?؟!،]/g, '')
      .trim();

    const greetings = [
      'مرحبا',
      'هلا',
      'السلام عليكم',
      'هاي',
      'hi',
      'hello',
      'صباح الخير',
      'مساء الخير',
    ];

    if (greetings.includes(normalized) && files.length === 0) {
      const result: Message[] = [
        ...base,
        { role: 'assistant', content: t(GREETING, "Hi, I’m AiFBall, your football assistant. What would you like to know?") },
      ];

      setMessages(result);
      saveSession(id, conversationId, result);
      return;
    }

    if (language === 'ar' && files.length === 0 && /^(?:اعرض\s+)?(?:معاينة|نموذج|تجربة)\s+(?:تقرير فوتبلاي|التقرير التفاعلي)[.!؟?]*$/.test(query.trim())) {
      const result: Message[] = [...base, {
        role: 'assistant',
        content: 'معاينة تقرير فوتبلاي. المباراة والقيم والإحداثيات افتراضية للتوضيح فقط.\n<aifball-analysis-demo />',
        userQuery: query,
      }];
      setMessages(result);
      saveSession(id, conversationId, result);
      return;
    }

    const standingsRequest = !liveStats && !era && !fan && files.length === 0 && !footballTriviaIntent(scopedQuestion) && responseLanguage !== 'other' ? resolveStandingsRequest(query) : null;
    if (standingsRequest) {
      const seasonAttribute = standingsRequest.season ? ` season="${standingsRequest.season}"` : '';
      const content = `<aifball-standings league="${standingsRequest.league}"${seasonAttribute} lang="${responseLanguage}" />`;
      const result: Message[] = [...base, { role: 'assistant', content, userQuery: query }];
      setMessages(result);
      saveSession(id, conversationId, result);
      return;
    }

    const tacticalRequest = !liveStats && !era && responseLanguage === 'ar' && files.length === 0 ? resolveTacticalRequest(query) : null;
    if (tacticalRequest) {
      const content = `<aifball-tactics lesson="${tacticalRequest}" />`;
      const result: Message[] = [...base, { role: 'assistant', content, userQuery: query }];
      setMessages(result);
      saveSession(id, conversationId, result);
      return;
    }

    const topic = !era && scopedQuestion === query && !analysisModeForQuery(query,previousText)
      ? followupTopic(query,priorTopic) : undefined;
    const lookupSeed = (liveStats || topic || careerQuery || clubQuery || sportContext(scopedQuestion)) ? '' : playerLookupSeed(query, { conversationId, hasImage: files.length > 0 });
    const initial: Message[] = [
      ...base,
      { role: 'assistant', content: liveStats ? 'جاري البحث…' : lookupSeed,
        liveRead: liveStats ? { owner: user?.id ?? null, started: Date.now() } : undefined,
        userQuery: query, clubQuery, askTopic: nextTopic(scopedQuestion,topic) },
    ];

    setReplyStage('start');
    setMessages(initial);
    // Persist the question immediately so iOS page suspension cannot erase it.
    saveSession(id, conversationId, initial);
    if (liveStats) {
      await resumeLive(id, conversationId, initial);
      return;
    }
    setLoading(true);
    setChatNotice('');

    const controller = new AbortController();
    activeRequest.current = controller;
    activeRequestSession.current = id;

    const timeoutId = window.setTimeout(() => controller.abort(), 240000);
    const started = performance.now();
    let firstByteMs: number | null = null;
    let firstAnswerMs: number | null = null;
    let firstDisplayMs: number | null = null;
    let streamedChunks = 0;
    let responseDone = false;
    let durableHandled = false;

    let answer = lookupSeed;
    let conv = conversationId;
    let receivedAnswer = false;
    let latest = initial;
    // Save the latest received tokens before Safari is backgrounded.
    const ownsStream = () => streams.current.get(id)?.controller === controller;
    const persistOnBackground = () => {
      if (!durableHandled && (ownsStream() || activeRequest.current === controller)) saveSession(id, conv, latest);
    };
    window.addEventListener('pagehide', persistOnBackground);
    document.addEventListener('visibilitychange', persistOnBackground);
    let renderFrame = 0, painted = lookupSeed, lastPaint = 0;
    let finishPaint: (() => void) | undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ownsView = () => !controller.signal.aborted && activeRequest.current === controller && activeRequestSession.current === id;
    let visualTarget = painted;
    const paintAnswer = (now: number) => {
      renderFrame = 0;
      if (!ownsView()) { finishPaint?.(); return; }
      const target = latest[latest.length - 1];
      // At most one React pass per ~32ms for bursts, never wait
      // for a second network packet to paint the initial words.
      if (!painted || now - lastPaint >= 31 || !visualTarget.startsWith(painted)) {
        painted = nextReplyFrame(painted, visualTarget, reduced || document.hidden);
        if (firstDisplayMs === null && painted && painted !== lookupSeed) firstDisplayMs = performance.now() - started;
        lastPaint = now;
        setMessages(painted === target.content ? latest :
          [...base, { ...target, content: painted, thinkingTime: undefined }]);
      }
      if (painted !== visualTarget) renderFrame = window.requestAnimationFrame(paintAnswer);
      else finishPaint?.();
    };
    const update = (content: string, elapsed?: number, replace = false) => {
      latest = [...base, { ...latest[latest.length - 1], content, thinkingTime: elapsed }];
      visualTarget = visibleAnswer(content,query,elapsed===undefined);
      if ((replace && painted.length > 0) || !visualTarget.startsWith(painted)) {
        // A correction must immediately invalidate every queued preview.
        if (renderFrame) window.cancelAnimationFrame(renderFrame);
        renderFrame = 0;
        painted = visualTarget;
        if (ownsView()) setMessages(latest);
      } else if (painted !== visualTarget && !renderFrame) {
        renderFrame = window.requestAnimationFrame(paintAnswer);
      }
    };
    const drainProse = async () => {
      if (!renderFrame || reduced || document.hidden || !ownsView()) return;
      // Never hold completion indefinitely for a throttled/background tab.
      await new Promise<void>(resolve => {
        const finish = () => {
          window.clearTimeout(deadline);
          controller.signal.removeEventListener('abort', finish);
          document.removeEventListener('visibilitychange', finish);
          finishPaint = undefined;
          resolve();
        };
        const deadline = window.setTimeout(finish, 700);
        finishPaint = finish;
        controller.signal.addEventListener('abort', finish, { once: true });
        document.addEventListener('visibilitychange', finish, { once: true });
      });
    };

    // Never retry a generation or show a raw provider error to the user.
    const showRequestLimit = (status: number) => {
      if (status !== 429 && status !== 413) return false;
      if (!controller.signal.aborted && (activeRequest.current === controller || ownsStream())) {
        update(status === 429
          ? t('وصلت الطلبات إلى الحد المسموح. انتظر قليلًا ثم أعد المحاولة.', 'Request limit reached. Wait a moment and try again.')
          : t('حجم الطلب أكبر من المسموح. قلّل حجم المرفقات أو اختصر الرسالة.', 'Request too large. Use smaller attachments or shorten the message.'));
      }
      return true;
    };

    try {
      // Resolve fixture follow-ups directly against the stats provider, not a new background generation.
      if (!storyRequest && !pinned && !liveStats && !resultTurn && !requestedTeam(scopedQuestion) && !fan?.season && user?.id && files.length === 0 && !fixture && !topic && !researchQuestion(scopedQuestion)) {
        const key = crypto.randomUUID();
        const durable = await startChatJob({ query: scopedQuestion, language, conversation_id: conversationId, idempotency_key: key }, controller.signal);
        if (controller.signal.aborted) return;
        if (durable.kind === 'started') {
          const pending = { jobId: durable.id, sessionId: id, ownerId: user.id };
          durableJobRef.current = pending;
          try { localStorage.setItem(DURABLE_JOB_KEY, JSON.stringify(pending)); } catch { setChatNotice('تعذر حفظ البحث على هذا الجهاز؛ أبقِ الصفحة مفتوحة حتى يكتمل.'); }
          // The four-minute deadline is for direct streams and job creation.
          // An acknowledged job has its own bounded foreground polling window.
          window.clearTimeout(timeoutId);
          durableHandled = true;
          await pollDurableJob(durable.id, id, user.id, controller.signal);
          return;
        }
        if (durable.kind === 'blocked') {
          const notice = durable.reason === 'auth'
            ? t('سجّل الدخول مجددًا لبدء البحث.', 'Sign in again to start the search.')
            : t('تعذر تأكيد بدء البحث. لم نرسل طلبًا بديلًا تلقائيًا؛ تحقق من السجل قبل إعادة الإرسال.', 'Could not confirm the search started. No replacement request was sent automatically; check history before resending.');
          setChatNotice(notice);
          update((lookupSeed ? lookupSeed + '\n\n' : '') + notice);
          return;
        }
      }
      if (controller.signal.aborted) return;
      const owner = user?.id ?? null;
      streams.current.set(id, {controller, owner, checkpoint:persistOnBackground});
      latest = [...base, {...initial[initial.length-1], streamOwner:owner}];
      try { sessionStorage.setItem(streamKey,id); } catch {}
      persistOnBackground();
      const difyFiles: {
        type: string;
        transfer_method: string;
        upload_file_id: string;
      }[] = [];

      for (const item of files) {
        const form = new FormData();
        form.append('file', item.file);

        const upload = await fetch('/api/files/upload', {
          method: 'POST',
          body: form,
          signal: controller.signal,
        });

        if (!upload.ok && showRequestLimit(upload.status)) return;
        if (!upload.ok) throw new Error('تعذر رفع الصورة.');

        const data = await upload.json();

        if (!data?.id) {
          throw new Error('لم يرجع خادم الملفات معرفًا للصورة.');
        }

        difyFiles.push({
          type: 'image',
          transfer_method: 'local_file',
          upload_file_id: data.id,
        });
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: scopedQuestion,
          ...(fan?.kind==='news'&&/^(وش|ايش) (علوم|وضع|اخبار|أخبار) (الاتحاد|الهلال|النصر|الأهلي|الاهلي)[؟?!. ]*$/.test(query)?{club_brief:true}:{}),
          ...(topic ? { prior_question: topic } : {}),
          language,
          conversation_id: conversationId,
          documentary_context: (() => {
            const previous = [...messages].reverse().find(m => m.role === 'assistant');
            if (!previous || !/يتوفر وثائقي/.test(previous.content)) return '';
            const topic = [...messages].reverse().find(m => m.role === 'user');
            return [topic?.content || '', previous.content].join('\n').slice(0, 6000);
          })(),
          ...(pinned ? { result_fixture: pinned } : {}),
          ...(fixture ? { summary_fixture: fixture } : {}),
          has_match_context: Boolean(fixture) || /<aifball-match-report\b/i.test(previousText),
          analysis_mode: analysisModeForQuery(query, messages[messages.length - 1]?.role === 'assistant' ? messages[messages.length - 1].content : ''),
          ...(difyFiles.length ? { files: difyFiles } : {}),
        }),
        signal: controller.signal,
      });

      if (!res.ok && showRequestLimit(res.status)) return;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!res.body) throw new Error('لا يوجد تدفق استجابة من الخادم.');

      const streamedAnswer = createChatAnswer();
      if (lookupSeed) streamedAnswer.apply({ event: 'aifball_player_seed', answer: lookupSeed });
      let workflowStarted = false;
      await consumeChatStream(res.body, event => {
        if (typeof event.conversation_id === 'string' && event.conversation_id) {
          conv = event.conversation_id;
          if (ownsView()) setConversationId(conv);
        }
        if (event.event === 'error' || (event.event === 'workflow_finished' &&
            (event.data as DataRecord | undefined)?.status === 'failed')) {
          throw new Error('Dify stream error');
        }
        if (event.event === 'workflow_started') workflowStarted = true;
        if (controller.signal.aborted || !ownsStream()) return false;
        const resultFixture = summaryFixture(event.result_fixture);
        if (resultFixture?.event && resultFixture.date) {
          latest = [...base,{...latest[latest.length-1],resultFixture}];
        }
        const phase = replyPhase(event);
        if (phase && !receivedAnswer && ownsView()) setReplyStage(phase);
        const next = streamedAnswer.apply(event);
        if (next !== null) {
          answer = next;
          if (firstAnswerMs === null && event.event !== 'aifball_player_seed' && answer.length > 0) firstAnswerMs = performance.now() - started;
          receivedAnswer = answer.trim().length > 0;
          update(answer, undefined, event.event === 'message_replace');
        }
        if ((event.event === 'message_end' && !workflowStarted) || event.event === 'workflow_finished') {
          responseDone = true;
          if (receivedAnswer) update(answer, Math.max(1, Math.floor((performance.now() - started) / 1000)));
          return false;
        }
      }, () => {
        streamedChunks++;
        if (firstByteMs === null) firstByteMs = performance.now() - started;
      });

      if (receivedAnswer && responseDone) await drainProse();
      if (receivedAnswer && !responseDone) {
        update(`${answer}\n\n${t('انقطع الاتصال قبل اكتمال الرد.', 'The connection ended before the reply finished.')}`);
      }

      if (!receivedAnswer) {
        update(t('لم يصل رد من المساعد. حاول مرة أخرى.', 'No reply was received. Try again.'));
      }
    } catch (error) {
      if (controller.signal.aborted && activeRequest.current !== controller && !ownsStream()) return;
      latest = latest.map((m,i)=>i===latest.length-1 ? {...m,requestFailed:true} : m);
      const aborted = controller.signal.aborted;

      const message = aborted
        ? t('انتهت مهلة البحث قبل اكتمال الرد.', 'The connection ended before the reply finished. You can send the question again.')
        : t('تعذّر إكمال الرد الآن.', 'Could not finish this reply.');

      update(
        answer
          ? `${answer}\n\n${t('انقطع الاتصال قبل اكتمال الرد.', 'The connection ended before the reply finished.')}`
          : message
      );

      console.error('AiFBall chat error:', error);
    } finally {
      window.removeEventListener('pagehide', persistOnBackground);
      document.removeEventListener('visibilitychange', persistOnBackground);
      window.clearTimeout(timeoutId);

      const ownsRequest = activeRequest.current === controller;
      if (ownsRequest) {
        activeRequest.current = null;
      }

      if (renderFrame) window.cancelAnimationFrame(renderFrame);
      const finishing = ownsStream();
      if (finishing) {
        streams.current.delete(id);
        // WebKit may reject the request before pagehide during a reload.
        // Keep the owner marker only for an interrupted stream, never replay it.
        const failed = latest.at(-1)?.requestFailed || !responseDone || !receivedAnswer;
        if (!failed) {
          try { if (sessionStorage.getItem(streamKey) === id) sessionStorage.removeItem(streamKey); } catch {}
        }
        latest = [...base, {...latest[latest.length-1],
          streamOwner:failed ? latest.at(-1)?.streamOwner : undefined, requestFailed:failed}];
      }
      if (!durableHandled && (ownsRequest || finishing)) {
        if (ownsRequest && activeRequestSession.current === id) {
          setMessages(latest);
          activeRequestSession.current = null;
          setLoading(false);
        }
        saveSession(id, conv, latest);
      }
      // Opt-in, local-only diagnostics. No query, response or personal data logged.
      if (typeof window !== 'undefined' && window.localStorage.getItem('aifball_debug_performance') === '1') {
        console.info('[AiFBall chat performance]', {
          firstByteMs: firstByteMs === null ? null : Math.round(firstByteMs),
          firstAnswerMs: firstAnswerMs === null ? null : Math.round(firstAnswerMs),
          firstDisplayMs: firstDisplayMs === null ? null : Math.round(firstDisplayMs),
          totalMs: Math.round(performance.now() - started),
          streamedChunks,
          completed: responseDone,
        });
      }
    }
  };

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      if (themePreference === 'system') setIsDarkMode(event.matches);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [themePreference]);

  const toggleTheme = () => {
    const next: ThemePreference = themePreference === 'system' ? 'light' : themePreference === 'light' ? 'dark' : 'system';
    setThemePreference(next);
    setIsDarkMode(next === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : next === 'dark');
    localStorage.setItem(THEME_KEY, next);
  };

  const openSession = (session: ChatSession) => {
    const latest = sessionsRef.current.find(item => item.id === session.id) || session;
    const runningHere = activeRequestSession.current === session.id &&
      activeRequest.current && !activeRequest.current.signal.aborted;
    if (runningHere) {
      // Opening the active history entry must not cancel its server-job polling.
      setCurrentSessionId(latest.id);
      setConversationId(latest.conversationId || '');
      setMessages(latest.messages || []);
      setSidebarOpen(false);
      return;
    }
    leaveChat();
    setLoading(false);

    const stream = streams.current.get(session.id);
    if (latest.messages?.at(-1)?.streamOwner !== undefined &&
        latest.messages.at(-1)?.streamOwner !== (user?.id ?? null)) {
      setMessages([]);
      setCurrentSessionId('');
      setConversationId('');
      setChatNotice('افتح المحادثة من الحساب الذي بدأ البحث.');
      return;
    }
    setCurrentSessionId(session.id);
    setConversationId(latest.conversationId || '');
    setMessages(latest.messages || []);
    setSidebarOpen(false);
    if (stream && stream.owner === (user?.id ?? null)) {
      activeRequest.current = stream.controller;
      activeRequestSession.current = session.id;
      setLoading(true);
      try { sessionStorage.setItem(streamKey,session.id); } catch {}
      stream.checkpoint();
      setMessages(sessionsRef.current.find(item=>item.id===session.id)?.messages || latest.messages);
      setConversationId(sessionsRef.current.find(item=>item.id===session.id)?.conversationId || '');
      return;
    }
    if (latest.messages?.at(-1)?.streamOwner !== undefined) {
      const restored = interrupted(latest.messages);
      setMessages(restored);
      saveSession(session.id, latest.conversationId, restored);
      return;
    }
    if (latest.messages?.at(-1)?.liveRead) {
      void resumeLive(session.id, latest.conversationId || '', latest.messages);
      return;
    }
    try { sessionStorage.removeItem(LIVE_KEY); } catch {}
    let pending: PendingChatJob | null = null;
    try { pending = pendingChatJob(JSON.parse(localStorage.getItem(DURABLE_JOB_KEY) || 'null'), user?.id); } catch {}
    if (pending?.sessionId === session.id) {
      durableJobRef.current = pending;
      const controller = new AbortController();
      activeRequest.current = controller;
      activeRequestSession.current = session.id;
      setLoading(true);
      void pollDurableJob(pending.jobId, session.id, pending.ownerId, controller.signal).finally(() => {
        if (activeRequest.current === controller) activeRequest.current = null;
      });
    }
  };

  return (
    <div
      dir={language === 'en' ? 'ltr' : 'rtl'}
      lang={language}
      className={`flex flex-col h-[100dvh] relative overflow-hidden font-thmanyah transition-colors duration-300 ${
        isDarkMode
          ? (messages.length ? 'bg-[#101b18] text-white' : 'bg-[#022c22] text-white')
          : 'bg-white text-black'
      }`}
    >
      {messages.length === 0 && (
      <>
      <div aria-hidden="true" className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          stroke={isDarkMode ? '#ffffff' : '#15803d'}
          strokeWidth="1.2"
          strokeOpacity={isDarkMode ? 0.11 : 0.08}
        >
          {/* خط منتصف الملعب وقوس الدائرة في المساحة العليا بعيداً عن بطاقات الأسئلة */}
          <path d="M0 290H390" />
          <path d="M132 290A63 63 0 0 0 258 290" />
        </svg>
      </div>
      </>
      )}

      <style jsx global>{`
        .ask-thread { --muted: #69736e; --rule:#e5eae8; --ink:#19241f; --accent:#087554; --soft:#f1f4f3; color:var(--ink); }
        .ask-thread.night { --muted:#abbab4; --rule:#32423d; --ink:#f0f5f3; --accent:#69dcaf; --soft:#263631; }
        .ask-thread { max-width: 46rem; width:100%; align-self:center; padding: 6px 10px 28px; margin-inline:auto; }
        .ask-thread .ask-turn + .ask-turn { margin-block-start:22px; }
        .ask-thread .ask-turn[data-speaker="user"] { display:flex; justify-content:flex-start; }
        .ask-bubble { width:fit-content; max-width:86%; border-radius:20px; border-start-start-radius:7px; background:var(--soft); padding:10px 16px; white-space:pre-wrap; overflow-wrap:anywhere; line-height:1.7; font-size:1rem; }
        .ask-answer { font-size:1rem; line-height:1.87; overflow-wrap:anywhere; min-width:0; }
        .ask-answer > p { color:inherit; font-size:inherit; line-height:inherit; margin:0 0 .65em; }
        .ask-answer > p:last-child { margin:0; }
        .ask-answer > p strong, .ask-answer table strong { color:inherit; font-weight:700; }
        .ask-answer > :is(h1,h2,h3,h4) { color:inherit; line-height:1.55; margin-block:1.1em .35em; font-size:1.12em; }
        .ask-answer > :first-child { margin-block-start:0; }
        .ask-data { overflow-x:auto; overscroll-behavior-inline:contain; margin:16px 0 20px; }
        .ask-data table { min-width:100%; font-size:14px; line-height:1.55; font-variant-numeric:tabular-nums; }
        .ask-data :is(td,th) { text-align:center; border-bottom:1px solid var(--rule); white-space:nowrap; padding:11px 10px; }
        .ask-data :is(td,th):first-child { text-align:start; white-space:normal; min-width:94px; max-width:14rem; }
        .ask-data thead tr { background:transparent; }
        .ask-data th { color:var(--muted); font-weight:500; }
        .ask-data tr:last-child td { border-bottom:0; }
        .ask-data tr[data-total] { font-weight:700; color:var(--accent); background:var(--soft); }
        .ask-activity { color:var(--muted); display:flex; gap:8px; align-items:center; font-size:13px; min-height:26px; margin-block-end:10px; }
        .ask-activity [role=timer] { font-variant-numeric:tabular-nums; }
        .ask-activity::before { content:""; width:8px; height:8px; border-radius:50%; background:var(--accent); animation:ask-pulse 1.25s ease-in-out infinite alternate; }
        .ask-actions { display:flex; align-items:center; gap:4px; margin:7px -5px 0; color:var(--muted); }
        .ask-actions > button, .ask-actions summary { min-height:36px; min-width:36px; display:inline-grid; place-items:center; color:inherit; }
        .ask-actions summary::-webkit-details-marker { display:none; }
        .ask-actions svg { width:17px; height:17px; }
        .ask-actions > button:hover, .ask-actions summary:hover { background:var(--soft); color:var(--accent); }
        .ask-options { display:flex; gap:8px; overflow-x:auto; scrollbar-width:none; padding-block:10px 2px; }
        .ask-options::-webkit-scrollbar { display:none; }
        .ask-options button { border:1px solid var(--rule); border-radius:18px; flex:none; padding:6px 12px; font-size:13px; max-width:90%; text-align:start; }
        .ask-options button:hover { background:var(--soft); }
        .ask-composer { background:white; padding:8px 14px max(10px,env(safe-area-inset-bottom)); }
        .ask-composer.night { background:#101b18; }
        .ask-composer > div { max-width:46rem; }
        .ask-composer .ask-input { background:#f8faf9; border:1px solid #dce3e0; border-radius:26px; box-shadow:0 2px 9px #122c2110; align-items:center; }
        .ask-composer.night .ask-input { background:#20302b; border-color:#344840; }
        .ask-composer .ask-input:focus-within { border-color:#399c79; }
        .ask-composer textarea { font-size:16px; padding-inline:3px; }
        .ask-composer .ask-input > button:last-child { background:#087554; color:white; }
        .ask-composer .ask-input > button:last-child:disabled { background:#bac7c1; color:white; }
        @keyframes ask-pulse { to { opacity:.4; } }
        @media(prefers-reduced-motion:reduce) { .ask-activity::before { animation:none; } }
        @media(min-width:640px){ .ask-thread { padding-inline:0; } .ask-answer { font-size:17px; } }

        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }

        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }

        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: ${isDarkMode ? '#2E3338' : '#D1D5DB'};
          border-radius: 8px;
        }

        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #1D6B35;
        }
      `}</style>

      {/* طبقة القائمة الجانبية */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-30"
        />
      )}

      {/* القائمة الجانبية */}
      <aside
        className={`fixed top-0 right-0 h-full w-72 sm:w-80 backdrop-blur-md border-l z-40 transform transition-all duration-300 flex flex-col ${
          isDarkMode
            ? 'bg-emerald-950/55 backdrop-blur-2xl border-emerald-300/20'
            : 'bg-[#15543a] text-white border-emerald-800/30 shadow-2xl'
        } ${sidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div
          className={`flex items-center justify-between p-4 border-b ${
            isDarkMode ? 'border-white/10' : 'border-white/20'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <AiFBallLogo size="sm" />
            <span className="font-bold text-sm">
              {t('سجل البحوث والمحادثات', 'Chat history')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 rounded-lg hover:bg-white/10"
            aria-label={t('إغلاق القائمة', 'Close menu')}
          >
            <AppIcon name="close" size={18}/>
          </button>
        </div>

        <div className="p-3">
          <div className="mb-3 flex items-center justify-between gap-3 px-2 text-white">
            <span className="text-xs font-semibold">{t('لغة التطبيق', 'App language')}</span>
            <div dir="ltr" role="group" aria-label={t('لغة التطبيق', 'App language')} className="flex gap-1 rounded-lg border border-white/25 p-0.5">
              {(['ar', 'en'] as const).map(lang => (
                <button key={lang} type="button" aria-label={lang === 'ar' ? 'العربية' : 'English'}
                  aria-pressed={language === lang} onClick={() => changeLanguage(lang)}
                  className={`min-h-8 min-w-9 rounded-md px-2 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${language === lang ? 'bg-white text-emerald-900' : 'text-white hover:bg-white/10'}`}>
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={startNewChat}
            className="w-full py-2.5 px-4 rounded-xl bg-[#1D6B35] hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow"
          >
            <span>+</span>
            <span>{t('بدء محادثة جديدة', 'New chat')}</span>
          </button>
          <div className="mt-4 space-y-1.5">
            <p className={`px-2 pb-1 text-[10px] font-bold ${isDarkMode ? 'text-gray-500' : 'text-white'}`}>{t('مراكز فوتبلاي', 'AiFBall centers')}</p>
            <button type="button" onClick={() => { setSidebarOpen(false); setShowLiveScores(true); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start text-xs font-bold transition ${isDarkMode ? 'text-gray-200 hover:bg-white/5' : 'text-white hover:bg-emerald-700/50'}`}>
              <AppIcon name="pitch" size={19} className={isDarkMode ? "text-emerald-500" : "text-white"}/><span>{t('مباشر', 'Live')}</span>
              <span className="mr-auto w-1.5 h-1.5 rounded-full bg-gray-300" aria-hidden="true"/>
            </button>
            <button type="button" onClick={() => { setSidebarOpen(false); setShowStandings(true); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start text-xs font-bold transition ${isDarkMode ? 'text-gray-200 hover:bg-white/5' : 'text-white hover:bg-emerald-700/50'}`}>
              <AppIcon name="chart" size={19} className={isDarkMode ? "text-emerald-500" : "text-white"}/><span>{t('الترتيب', 'Standings')}</span>
            </button>
            <button type="button" onClick={() => { setSidebarOpen(false); window.location.assign('/news'); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start text-xs font-bold transition ${isDarkMode ? 'text-gray-200 hover:bg-white/5' : 'text-white hover:bg-emerald-700/50'}`}>
              <AppIcon name="activity" size={19} className={isDarkMode ? "text-emerald-500" : "text-white"}/><span>{t('آخر أخبار كرة القدم · 24 ساعة', 'Football news · 24 hours')}</span>
            </button>
            <button type="button" onClick={() => { setSidebarOpen(false); window.location.assign('/preview/transfers'); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start text-xs font-bold transition ${isDarkMode ? 'text-gray-200 hover:bg-white/5' : 'text-white hover:bg-emerald-700/50'}`}>
              <AppIcon name="activity" size={19} className={isDarkMode ? "text-emerald-500" : "text-white"}/><span>{t('مركز الانتقالات', 'Transfer center')}</span>
            </button>
            <button type="button" onClick={() => { setSidebarOpen(false); window.location.assign("/fantasy"); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start text-xs font-bold transition ${isDarkMode ? 'text-gray-200 hover:bg-white/5' : 'text-white hover:bg-emerald-700/50'}`}>
              <AppIcon name="chart" size={19} className={isDarkMode ? "text-emerald-500" : "text-white"}/><span>{t('الفانتازي', 'Fantasy')}</span>
            </button>
            <button type="button" onClick={() => { setSidebarOpen(false); void sendMessage('اعرض مكتبة التمارين'); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start text-xs font-bold transition ${isDarkMode ? 'text-gray-200 hover:bg-white/5' : 'text-white hover:bg-emerald-700/50'}`}>
              <AppIcon name="activity" size={19} className={isDarkMode ? "text-emerald-500" : "text-white"}/><span>{t('التمارين', 'Training')}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1.5 custom-scrollbar">
          <input aria-label={t('البحث في المحادثات', 'Search chats')} placeholder={t('ابحث في المحادثات…', 'Search chats…')} value={historySearch} onChange={event => setHistorySearch(event.target.value)} className={`w-full rounded-lg border px-3 py-2 text-sm mb-3 outline-none focus:border-emerald-600 ${isDarkMode ? 'border-emerald-700/30 bg-transparent text-white placeholder:text-gray-400' : 'border-emerald-900/20 bg-white text-slate-900 placeholder:text-slate-500'}` } />
          {sessions.filter(session => session.title.toLocaleLowerCase().includes(historySearch.trim().toLocaleLowerCase())).map((session) => (
            <button
              type="button"
              key={session.id}
              onClick={() => { followTail.current = true; openSession(session); }}
              className={`w-full text-start p-3 rounded-xl cursor-pointer text-xs truncate transition border ${
                isDarkMode
                  ? 'bg-white/5 hover:bg-white/10 text-gray-300 border-transparent'
                  : 'bg-emerald-800/50 hover:bg-emerald-700/70 text-white border-emerald-600/30'
              }`}
            >
              {session.title}
            </button>
          ))}
        </div>

        <div
          className={`p-4 border-t mt-auto ${
            isDarkMode
              ? 'border-emerald-500/40 bg-emerald-950/60 backdrop-blur-xl'
              : 'border-emerald-600/30 bg-[#10452f]'
          }`}
        >
          <SignedOut>
            <SignInButton mode="modal">
              <button
                type="button"
                className="w-full py-3 px-4 rounded-xl bg-[#1D6B35] hover:bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg"
              >
                {t('تسجيل الدخول', 'Sign in')}
              </button>
            </SignInButton>
          </SignedOut>

          <SignedIn>
            <div
              className={`flex items-center justify-between p-3 rounded-xl border ${
                isDarkMode
                  ? 'bg-white/5 border-white/5'
                  : 'bg-emerald-800/60 border-emerald-600/30 text-white shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3 w-full">
                <UserButton
                  appearance={{
                    elements: {
                      userButtonAvatarBox:
                        'w-9 h-9 rounded-full border-2 border-emerald-500/30',
                    },
                  }}
                />

                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-xs font-bold truncate">
                    {user?.fullName || user?.firstName || t('حسابي', 'My account')}
                  </span>
                  <span className="text-[10px] text-emerald-500 mt-1">
                    متصل الآن
                  </span>
                </div>
              </div>
            </div>
          </SignedIn>
        </div>
      </aside>

      {/* الشريط العلوي */}
      <header
        className={`flex items-center justify-between px-3.5 sm:px-6 py-2.5 border-b sticky top-0 z-20 backdrop-blur-md ${
          isDarkMode
            ? 'border-emerald-500/40 bg-emerald-950/45 backdrop-blur-xl'
            : 'border-gray-200 bg-white/80'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
              isDarkMode
                ? 'bg-white/5 border-white/10'
                : 'bg-gray-100 border-gray-200'
            }`}
            aria-label={t('فتح القائمة', 'Open menu')}
          >
            <AppIcon name="menu"/>
          </button>

          <img src="/MagicEraser_batch_000.png" alt={t('شعار فوتبلاي', 'AiFBall logo')} width={48} height={48} className="h-12 w-12 shrink-0 object-contain" decoding="async" />

          <div>
            <h1 className="text-base font-bold leading-tight">{t('فوتبلاي', 'AiFBall')}</h1>
            <p className="text-[10px] font-medium text-emerald-500">
              {t('صديقك الرياضي', 'Your football companion')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <NotificationSettings language={language} isDark={isDarkMode} />
          <button type="button" onClick={() => setShowStandings(true)} aria-label={t('جداول الترتيب', 'Standings')} title={t('جداول الترتيب', 'Standings')}
            className="hidden sm:flex h-9 px-3 rounded-xl border border-emerald-500/30 bg-emerald-600/10 text-emerald-500 items-center justify-center gap-2 font-bold text-xs">
            <span aria-hidden="true">▤</span><span className="hidden sm:inline">{t('جداول الترتيب', 'Standings')}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLiveScores(true)}
            className="px-3 py-1.5 rounded-xl border border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 flex items-center gap-2 font-bold text-xs"
          >
            <span className="w-2 h-2 rounded-full bg-gray-300" />
            {t('مباشر', 'Live')}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
              isDarkMode
                ? 'bg-white/5 border-white/10 text-yellow-400'
                : 'bg-gray-100 border-gray-200 text-gray-600'
            }`}
            aria-label={`المظهر: ${themePreference === 'system' ? 'تلقائي حسب الجوال' : themePreference === 'light' ? 'نهاري' : 'ليلي'}. اضغط للتبديل`}
            title={`المظهر: ${themePreference === 'system' ? 'تلقائي حسب الجوال' : themePreference === 'light' ? 'نهاري' : 'ليلي'}`}
          >
            <AppIcon name={themePreference === 'system' ? 'smartphone' : themePreference === 'dark' ? 'moon' : 'sun'}/>
          </button>

          <button
            type="button"
            onClick={startNewChat}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border hidden sm:block ${
              isDarkMode
                ? 'bg-white/5 border-white/10'
                : 'bg-gray-100 border-gray-200'
            }`}
          >
            + محادثة جديدة
          </button>
        </div>
      </header>

      {intro && (
        <button type="button" aria-label={t('تخطي المقدمة', 'Skip intro')} onClick={() => setIntro(false)} className="aifball-intro fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_center,#114333,#050e0b_70%)] text-white ">
          <style>{`@keyframes glass-orbit{from{transform:translateY(4vh);opacity:0}18%{opacity:1}70%{opacity:1}to{transform:translateY(-90vh);opacity:0}}`}</style>
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-[30vh] grid h-[150vh] grid-cols-5 place-items-center gap-4 px-4 mix-blend-screen [animation:glass-orbit_1.2s_ease-in-out_both] sm:grid-cols-9">
            {Array.from({length: 28}, (_, index) => {
              const logos = [536,47,87,55,54,53,42];
              const slot = (index * 5) % 14;
              const artwork = slot - logos.length;
              const src = artwork < 0 ? `https://images.fotmob.com/image_resources/logo/leaguelogo/${logos[slot]}.png` : introArtwork[artwork];
              const filter = artwork < 2 ? 'brightness(0) invert(1)' : [2,5,6].includes(artwork) ? 'grayscale(1) invert(1) contrast(3)' : 'grayscale(1) contrast(3) brightness(1.4)';
              return <img key={index} src={src} alt="" width={80} height={56} decoding="async" style={{filter, opacity: .14 + (index % 4) * .04}} className="h-9 w-full max-w-20 object-contain sm:h-14" onError={event => { event.currentTarget.hidden = true; }} />;
            })}
          </span>
          <span className="relative flex flex-col items-center gap-6">
            <span className="my-4 scale-150 sm:scale-[1.8]"><OriginalBrandLogo size="lg" /></span>
            <span className="text-sm font-normal text-white/80">{t('من الرياض إلى العالم', 'From Riyadh to the world')}</span>
          </span>
        </button>
      )}

      {/* المحتوى الرئيسي */}
      <main onScroll={event=>{
          const el=event.currentTarget;
          followTail.current=el.scrollHeight-el.scrollTop-el.clientHeight<72;
        }} className="flex-1 min-w-0 overflow-y-auto px-2 sm:px-8 py-3 sm:py-6 max-w-4xl w-full mx-auto flex flex-col relative z-10 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="w-full shrink-0" style={{ fontFamily: "var(--font-thmanyah), sans-serif" }}>
            <div className="self-start">
              <div className="text-start space-y-1 mb-3 px-1">
                <div className={`inline-flex items-center gap-2 text-xs sm:text-sm font-bold pb-1 border-b-2 border-emerald-500/40 ${isDarkMode ? 'text-emerald-300' : 'text-emerald-900'}`}>
                  <AppIcon name="pitch"/>
                  <span>{t('بيت كرة القدم', 'HOME OF FOOTBALL')}</span>
                </div>

                <p
                  className={`text-sm sm:text-base leading-relaxed max-w-2xl ${
                    isDarkMode ? 'text-gray-100' : 'text-gray-800'
                  }`}
                >
                  {t('من الرياض إلى العالم', 'From Riyadh to the World')}
                </p>
              </div>

              <nav aria-label={t('اختصارات فوتبلاي', 'AiFBall shortcuts')} className="grid grid-cols-4 gap-2">
                {[
                  { title: t('إضافة التطبيق للرئيسية', 'Install app'), icon: 'plus', install: true },
                  { title: t('الأكاديمية التدريبية', 'Training academy'), icon: 'activity', href: '/academy' },
                  { title: 'FC 27', icon: 'pitch', href: 'https://www.futbin.com/' },
                  { title: t('ملخصات المباريات', 'Match highlights'), icon: 'pitch', highlights: true },
                ].map(item => {
                  const style = 'flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-300/35 p-2 text-center text-[10px] font-bold backdrop-blur-md transition focus-visible:outline focus-visible:outline-emerald-600 sm:text-sm' + (isDarkMode ? ' bg-emerald-900/45 backdrop-blur-xl text-white hover:bg-emerald-950/45' : ' bg-white/60 text-gray-900 hover:bg-emerald-950/50 backdrop-blur-xl');
                  const label = <>{item.href ? <svg aria-hidden="true" width="27" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={isDarkMode ? "text-emerald-300" : "text-emerald-800"}><path d="M7 7h10a4 4 0 0 1 4 3l1 5a2 2 0 0 1-3 2l-3-3H8l-3 3a2 2 0 0 1-3-2l1-5a4 4 0 0 1 4-3Z"/><path d="M7 9v4m-2-2h4m7-1h.01m3 2h.01"/></svg> : <AppIcon name={item.icon} size={23} className={isDarkMode ? "text-emerald-300" : "text-emerald-800"}/>}<span>{item.title}</span></>;
                  return item.href ? <a key={item.title} href={item.href} className={style}>{label}</a> :
                    <button key={item.title} type="button" className={style} onClick={() => { if (item.install) setShowInstallHelp(open => !open); else if (item.highlights) setShowHighlightsPicker(true);  }}>{label}</button>;
                })}
              </nav>
              {showInstallHelp && (
                <section className={`mb-4 rounded-xl border border-emerald-500/30 p-3 text-sm leading-7 ${isDarkMode ? 'bg-emerald-950/60 backdrop-blur-xl text-white' : 'bg-white text-gray-900'}`}>
                  <p>{t('آيفون: من سفاري اضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية.', 'iPhone: in Safari, tap Share, then Add to Home Screen.')}</p>
                  <p>{t('أندرويد: من قائمة المتصفح اختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.', 'Android: open the browser menu and select Install app or Add to Home Screen.')}</p>
                  <button type="button" onClick={() => setShowInstallHelp(false)} className="underline">{t('إغلاق', 'Close')}</button>
                </section>
              )}
            </div>

            <div className="mt-5 sm:mt-6 w-full space-y-1 text-center">
              <p className={isDarkMode ? 'text-emerald-300 font-bold text-lg sm:text-xl' : 'text-emerald-700 font-bold text-lg sm:text-xl'}>{t('الله حيه', 'Welcome!')} <span aria-hidden='true'>⚽</span></p>
              <h2 className={`text-[clamp(0.875rem,4vw,1.125rem)] font-bold leading-relaxed sm:text-xl ${isDarkMode ? 'text-white' : 'text-emerald-950'}`}>
                {t('ماذا تريد ان تعرف عن كرة القدم والرياضه ؟', 'What would you like to know about football and sports?')}
              </h2>
            </div>
            <HomeQuestions key={language} language={language} dark={isDarkMode} disabled={loading} onAsk={question => { void sendMessage(question); }} />
          </div>
        ) : (
          <div className={`ask-thread ${isDarkMode ? 'night' : ''}`}>
            <style>{`@keyframes aifball-word-enter { from { opacity: 0.5; } to { opacity: 1; } } .aifball-stream-word { animation: aifball-word-enter 115ms ease-out both; } .aifball-stream-row { animation: aifball-word-enter 165ms ease-out both; } @media (prefers-reduced-motion: reduce) { .aifball-stream-word, .aifball-stream-row { animation: none; } }`}</style>
            {messages.map((msg, index) => {
              const live = loading && index === messages.length - 1 && msg.role === 'assistant';
              const failed = msg.requestFailed || /^(?:تعذر إكمال الاتصال|تعذّر جلب إحصائيات المباراة المباشرة|لم أتمكن من تأكيد مباراة جارية|تعذر جلب بيانات مؤكدة من المصدر لهذه المباراة|تعذّر جلب بيانات مؤكدة|تعذر إكمال البحث|لم يصل رد من المساعد|Could not connect)/.test(msg.content);
              const body = msg.role === 'user' ? msg.content :
                live && msg.content==='جاري البحث…' ? '' : visibleAnswer(msg.content,msg.userQuery,live);
              return live || body.trim() || (msg.imageUrls?.length ?? 0) > 0 ? (
                <div key={index} className="ask-turn w-full min-w-0" data-speaker={msg.role}>
                  <div className={msg.role==='user' ? 'ask-bubble' : 'min-w-0 w-full'}>
                    {msg.role === 'user' ? (
                      <div
                        dir={detectLanguage(msg.content) === 'en' ? 'ltr' : 'rtl'}
                        className="min-w-0"
                      >
                        {msg.content}

                        {msg.imageUrls && msg.imageUrls.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-3">
                            {msg.imageUrls.map((url, imageIndex) => (
                              <img
                                key={imageIndex}
                                src={url}
                                alt={t('مرفق', 'Attachment')}
                                className="w-24 h-24 sm:w-32 sm:h-32 object-cover rounded-xl border border-white/20"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full">
                        {live && !directHighlightLoading &&
                          <ReplyClock key={currentSessionId+':'+index} stage={replyStage}
                            english={answerLocale(msg.userQuery || '',language)==='en'}
                            writing={Boolean(body.replace(/<[^>]*>/g,'').trim())} />}

                        <div
                          dir={
                            detectLanguage(msg.content.replace(/<[^>]*>/g, '').trim() || msg.userQuery) === 'en'
                              ? 'ltr'
                              : 'rtl'
                          }
                          className="ask-answer"
                        >
                          <StreamingFadeContext.Provider value={loading && index === messages.length - 1}>
                          {renderFormattedText(
                            body,
                            isDarkMode,
                            sendMessage,
                            msg.userQuery,
                            loading && index === messages.length - 1
                          )}
                          </StreamingFadeContext.Provider>
                          {msg.highlightVideo && <ChatVideoCard url={msg.highlightVideo.url} title={msg.highlightVideo.title} channel={msg.highlightVideo.channel} canEmbed={msg.highlightVideo.canEmbed} isDark={isDarkMode} />}
                          {!(loading && index === messages.length - 1) &&
                            wantsNews(msg.userQuery || '') && (
                              <FootballNewsCards
                                category={/(?:انتقالات|صفقات|ميركاتو|transfers)/i.test(msg.userQuery || '') ? 'transfers' : 'general'}
                                isDark={isDarkMode}
                              />
                            )}
                        </div>

                        {!loading && index===messages.length-1 && failed && msg.userQuery && !messages[index-1]?.imageUrls?.length && (
                          <button type="button" disabled={!!attachedFiles.length} onClick={()=>void sendMessage(msg.userQuery,true)}
                            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-500/50 px-4 py-2 text-sm font-bold">
                            <AppIcon name="refresh"/>{t('إعادة المحاولة','Try again')}
                          </button>
                        )}
                        {/* أدوات الرسالة */}
                        {!(loading && index === messages.length - 1) && <div
                          className="ask-actions"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              navigator.clipboard.writeText(body)
                            }
                            className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-gray-400"
                            aria-label={t('نسخ النص', 'Copy text')} title={t('نسخ النص', 'Copy text')}
                          >
                            <AppIcon name="copy"/>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              navigator.share?.({
                                title: t('فوتبلاي', 'AiFBall'),
                                text: body,
                                url: window.location.href,
                              })
                            }
                            className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-gray-400"
                            aria-label={t('مشاركة', 'Share')} title={t('مشاركة', 'Share')}
                          >
                            <AppIcon name="share"/>
                          </button>

                          <ReadAloudButton content={body}/>
                          <details className="relative"><summary aria-label={t('خيارات الرد الأخرى', 'More response options')} title={t('خيارات الرد الأخرى', 'More response options')} className="list-none cursor-pointer p-2 rounded-lg text-gray-400 hover:bg-emerald-500/10 [&::-webkit-details-marker]:hidden"><AppIcon name="more"/></summary><div className={`absolute z-30 bottom-full mb-2 start-0 rounded-xl border shadow-lg p-2 whitespace-nowrap ${isDarkMode?'bg-emerald-950/60 backdrop-blur-xl border-emerald-600/40':'bg-white border-gray-200'}`}>
                          <button
                            type="button"
                            onClick={() => {
                              const query = msg.userQuery;
                              if (query) sendMessage(query);
                            }}
                            disabled={loading}
                            className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-gray-400 disabled:opacity-40"
                            aria-label={t('إعادة التوليد', 'Regenerate')} title={t('إعادة التوليد', 'Regenerate')}
                          >
                            <AppIcon name="refresh"/><span className="text-xs ms-2">{t('إعادة التوليد', 'Regenerate')}</span>
                          </button></div></details>

                          <button
                            type="button"
                            onClick={() =>
                              setMessages((previous) => {
                                const next = previous.map((message, messageIndex) =>
                                  messageIndex === index
                                    ? {
                                        ...message,
                                        feedback:
                                          message.feedback === 'like'
                                            ? null
                                            : ('like' as const),
                                      }
                                    : message
                                );

                                saveSession(
                                  currentSessionId,
                                  conversationId,
                                  next
                                );

                                return next;
                              })
                            }
                            className={`p-1.5 rounded-lg ${
                              msg.feedback === 'like'
                                ? 'text-emerald-500'
                                : 'text-gray-400'
                            }`}
                            aria-pressed={msg.feedback === 'like'} aria-label={t('إعجاب', 'Like')} title={t('إعجاب', 'Like')}
                          >
                            <AppIcon name="like"/>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setMessages((previous) => {
                                const next = previous.map((message, messageIndex) =>
                                  messageIndex === index
                                    ? {
                                        ...message,
                                        feedback:
                                          message.feedback === 'dislike'
                                            ? null
                                            : ('dislike' as const),
                                      }
                                    : message
                                );

                                saveSession(
                                  currentSessionId,
                                  conversationId,
                                  next
                                );

                                return next;
                              })
                            }
                            className={`p-1.5 rounded-lg ${
                              msg.feedback === 'dislike'
                                ? 'text-red-500'
                                : 'text-gray-400'
                            }`}
                            aria-pressed={msg.feedback === 'dislike'} aria-label={t('عدم إعجاب', 'Dislike')} title={t('عدم إعجاب', 'Dislike')}
                          >
                            <AppIcon name="dislike"/>
                          </button>
                        </div>}
                        {!loading && !failed && index === messages.length - 1 && msg.content.trim() && (
                          <section aria-label={suggestion('أسئلة مقترحة', 'Suggested questions')}>
                            <div className="ask-options">
                              {(resultChips ?? finalQuestions(msg.content, suggestionsEn) ?? conceptQuestions(msg.content, suggestionsEn) ?? careerChips ?? sportChips ?? tableChips ?? teamChips ?? ((msg.content.includes('<aifball-player') || /اللاعب|مسير|راتب|عقد|قيمة سوقية|player|career/i.test(msg.userQuery ?? '')) ? playerFollowUpQuestions(msg.userQuery || '', msg.content, suggestionsEn) : /مبار|إحصا|احصا|نتائج|تشكيل|match|stats/i.test(msg.userQuery ?? '') ? [
                                suggestion('أعطني ملخص المباريات المذكورة في الرد.', 'Summarize the matches mentioned above.'),
                                suggestion('ما المباريات القادمة للفرق المذكورة؟', 'What are the next matches for these teams?'),
                                suggestion('من أبرز لاعب في المباراة؟ اعرض أداءه بالأرقام.', 'Who was the standout player? Show their statistics.'),
                                suggestion('ما آخر تغريدة من الحساب الرسمي للنادي عن المباراة؟', 'What did the club’s official account last post about the match?'),
                              ] : /نادي|فريق|club|team/i.test(msg.userQuery ?? '') ? [
                                suggestion('ما مباريات الفريق القادمة؟', 'What are the team’s next matches?'),
                                suggestion('لخّص آخر مباراة للفريق.', 'Summarize the team’s latest match.'),
                                suggestion('ما آخر تغريدة في حساب النادي الرسمي؟', 'What did the club’s official account last post?'),
                              ] : [
                                suggestion('ما أهم التفاصيل الإضافية عن هذا الموضوع؟', 'What else should I know about this?'),
                                suggestion('هل فيه أرقام أو أمثلة موثقة توضح الإجابة؟', 'Are there verified figures or examples that illustrate this?'),
                              ])).map(question => (
                                <button key={question} type="button" onClick={() => void sendMessage(question)}
                                  className="transition-colors">
                                  {question}
                                </button>
                              ))}
                            </div>
                          </section>
                        )}

                      </div>
                    )}
                  </div>
                </div>
              ) : null;
            })}

            {chatNotice && <div role="status" className="mx-auto my-2 max-w-xl rounded-lg border border-amber-500/30 px-3 py-2 text-xs text-amber-400">{chatNotice}</div>}
            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      {/* شريط المحادثة السفلي */}
      <footer
        className={messages.length ? `ask-composer relative z-20 ${isDarkMode?'night':''}` :
          `p-3 backdrop-blur-md border-t relative z-20 ${isDarkMode?'bg-[#131314]/90 border-white/10':'bg-white border-emerald-200'}`}
      >
        <div className="max-w-4xl mx-auto">
          {attachedFiles.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2 px-2">
              {attachedFiles.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 p-1.5 pr-3 rounded-lg border border-emerald-500/40"
                >
                  <img
                    src={item.url}
                    alt={t('مرفق', 'Attachment')}
                    className="w-8 h-8 object-cover rounded-md"
                  />

                  <span className="text-xs max-w-[120px] truncate" dir="ltr">
                    {item.file.name}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setAttachedFiles((previous) => {
                        URL.revokeObjectURL(previous[index].url);
                        return previous.filter(
                          (_, itemIndex) => itemIndex !== index
                        );
                      })
                    }
                    className="text-red-500"
                    aria-label={t('إزالة المرفق', 'Remove attachment')}
                  >
                    <AppIcon name="close" size={18}/>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div
            className={`ask-input flex items-end gap-1.5 sm:gap-2 border rounded-[24px] px-2.5 sm:px-3 py-2 shadow-lg transition-colors ${
              isDarkMode
                ? 'bg-emerald-950/60 backdrop-blur-xl border-emerald-500 focus-within:border-emerald-300'
                : 'bg-white border-emerald-500/70 focus-within:border-emerald-600'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              multiple
              accept="image/*"
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t('إرفاق ملف', 'Attach file')}
              className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-xl ${isDarkMode ? 'text-emerald-200 hover:text-white' : 'text-emerald-800 hover:text-emerald-600'}`}
            >
              +
            </button>

            <button
              type="button"
              onClick={handleVoiceSearch}
              title={t('بحث صوتي', 'Voice input')}
              className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full flex items-center justify-center ${
                isListening
                  ? 'bg-emerald-600 text-white animate-pulse'
                  : (isDarkMode ? 'text-emerald-200 hover:text-white' : 'text-emerald-800 hover:text-emerald-600')
              }`}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zM19 10v1a7 7 0 01-14 0v-1M12 18.5V22M8 22h8"
                />
              </svg>
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                event.currentTarget.style.height = 'auto';
                event.currentTarget.style.height = Math.min(event.currentTarget.scrollHeight, 104) + 'px';
              }}
              onKeyDown={(event) => {
                // Enter inserts a newline on iPhone, Android and desktop.
                // Sending is intentionally restricted to the visible send button.
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.stopPropagation();
                }
              }}
              aria-label={t('اكتب رسالتك', 'Write your message')}
              enterKeyHint="enter"
              placeholder={
                isListening
                  ? t('جاري الاستماع لصوتك...', 'Listening…')
                  : t('اسأل عن أي رياضة أو لاعب أو بطولة…', 'Ask about any sport, player or competition…')
              }
              className={`flex-1 min-w-0 max-h-[104px] resize-none overflow-y-auto bg-transparent px-2 sm:px-3 py-2 text-sm leading-6 focus:outline-none ${
                isDarkMode
                  ? 'text-white placeholder-gray-500'
                  : 'text-gray-900 placeholder-gray-400'
              }`}
            />

            <button
              type="button"
              onClick={() => loading ? stopGeneration() : void sendMessage()}
              disabled={!loading && (!input.trim() && !attachedFiles.length)}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1D6B35] hover:bg-emerald-600 disabled:bg-emerald-950/30 disabled:text-emerald-700 flex items-center justify-center text-white flex-shrink-0"
              aria-label={loading ? t('إيقاف التوليد', 'Stop generation') : t('إرسال الرسالة', 'Send message')}
            >
              {loading ? <span className="w-3.5 h-3.5 rounded-sm bg-current" aria-hidden="true" /> : '➤'}
            </button>
          </div>

          {!messages.length && (<p
            className={`text-[11px] text-center mt-2.5 ${
              isDarkMode ? 'text-gray-500' : 'text-gray-400'
            }`}
          >
            {t('منصة فوتبلاي للذكاء الاصطناعي الرياضي • by خالد العايش', 'AiFBall football AI • by Khaled Alayesh')}
          </p>)}
        </div>
      </footer>

      {showHighlightsPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4" onClick={() => setShowHighlightsPicker(false)}>
          <div role="dialog" aria-modal="true" aria-label={t('ملخصات المباريات', 'Match highlights')} onClick={e => e.stopPropagation()}
            className={`w-full max-w-3xl max-h-[92dvh] sm:max-h-[88vh] overflow-y-auto rounded-xl sm:rounded-3xl border shadow-2xl ${isDarkMode?'border-emerald-600/40 bg-[#062116] text-white':'border-emerald-600/20 bg-white text-slate-900'}`}>
            <div className={`sticky top-0 z-10 flex items-center justify-between border-b px-4 py-3 ${isDarkMode?'border-emerald-600/30 bg-[#062116]':'border-gray-200 bg-white'}`}>
              <h2 className="text-base font-extrabold">🎬 {t('ملخصات المباريات', 'Match highlights')}</h2>
              <button type="button" aria-label={t('إغلاق', 'Close')} onClick={() => setShowHighlightsPicker(false)} className="rounded-full px-3 py-2 text-lg">×</button>
            </div>
            <HighlightsPicker language={language} isDark={isDarkMode} disabled={loading}
              onRequest={(query) => { setShowHighlightsPicker(false); void sendMessage(query); }}
              onMatch={(match) => { setShowHighlightsPicker(false); void requestDirectHighlight(match); }}/>
          </div>
        </div>
      )}

      {showStandings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowStandings(false)}>
          <div role="dialog" aria-modal="true" aria-label={t('جداول الترتيب العالمية', 'Global standings')} onClick={event => event.stopPropagation()}
            className={`w-full max-w-5xl max-h-[92dvh] sm:max-h-[90vh] overflow-y-auto rounded-xl sm:rounded-3xl shadow-2xl ${isDarkMode ? 'bg-emerald-950/60 backdrop-blur-xl border border-emerald-600/40' : 'bg-white border border-gray-200'}`}>
            <div className={`sticky top-0 z-30 flex justify-between items-center p-2 sm:p-4 border-b ${isDarkMode ? 'bg-emerald-950/60 backdrop-blur-xl border-emerald-600/40' : 'bg-white border-gray-200'}`}>
              <h2 className="font-bold">{t('جداول الترتيب العالمية', 'Global standings')}</h2>
              <button type="button" aria-label={t('إغلاق جداول الترتيب', 'Close standings')} onClick={() => setShowStandings(false)} className="w-8 h-8 rounded-full"><AppIcon name="close" size={18}/></button>
            </div>
            <StandingsExplorer isDark={isDarkMode} language={language} />
          </div>
        </div>
      )}

      {/* نافذة النتائج المباشرة */}
      {showLiveScores && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setShowLiveScores(false)}
        >
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            lang={language}
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-scores-title"
            onClick={(event) => event.stopPropagation()}
            className={`relative w-full max-w-3xl max-h-[90vh] overflow-y-auto custom-scrollbar rounded-3xl shadow-2xl ${
              isDarkMode
                ? 'bg-emerald-950/60 backdrop-blur-xl border border-emerald-600/40'
                : 'bg-white border border-gray-200'
            }`}
          >
            <div
              className={`sticky top-0 z-10 flex items-center justify-between p-4 border-b ${
                isDarkMode
                  ? 'bg-emerald-950/60 backdrop-blur-xl border-emerald-600/40'
                  : 'bg-white border-gray-200'
              }`}
            >
              <h2 id="live-scores-title" className={`flex items-center gap-2 text-sm font-bold sm:text-lg ${isDarkMode ? 'text-emerald-200' : 'text-emerald-800'}`}>
                <AppIcon name="pitch" /> {t('مباشر', 'Live')}
              </h2>


              <button
                type="button"
                onClick={() => setShowLiveScores(false)}
                className="w-8 h-8 rounded-full hover:bg-white/10"
                aria-label={language === 'ar' ? 'إغلاق النتائج' : 'Close scores'}
              >
                <AppIcon name="close" size={18}/>
              </button>
            </div>

            <div className="p-2 sm:p-4">
              <LiveMatchCenter isDark={isDarkMode} language={language} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
