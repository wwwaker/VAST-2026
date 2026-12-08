import { ArrowDownRight, ArrowUpRight, Orbit } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { getJson } from "../../shared/api/http";
import { useRequest } from "../../shared/hooks/request";
import { ThemeSelect } from "../../shared/ui/ThemeSelect";
import { Discover, type DiscoverData, type RiverTarget } from "./Discover";
import { Disclosure } from "./Disclosure";
import { Trace, type TraceData } from "./Trace";
import { MailExchange } from "./MailExchange";
import type { MailViewState } from "./mailData";
import { AgentLandscape } from "./AgentLandscape";
import { AgentMatrix } from "./AgentMatrix";
import type { AgentViewState } from "./agent-activity";
import { Reproduce } from "./Reproduce";
import { RunShifts } from "./RunShifts";
import { RunMetricEvidence } from "./RunMetricEvidence";
import { initialRunSelection, matchedRuns, type ReproduceData } from "./run-comparison";

const chapters = [
  { id: "discover", name: "发现", dataset: "MC1", views: ["disclosure", "river", "roles"] },
  { id: "trace", name: "追踪", dataset: "MC2", views: ["mail", "landscape", "chord", "agents"] },
  { id: "reproduce", name: "复现", dataset: "CUSTOM", views: ["shifts", "petals", "radar"] },
] as const;

type Chapter = (typeof chapters)[number];
export type View = Chapter["views"][number];

const views: Record<View, { title: string; tab: string }> = {
  disclosure: { title: "公开消息如何出现", tab: "公开扩散" },
  river: { title: "危机消息河", tab: "消息河" },
  roles: { title: "角色排名演替", tab: "角色演替" },
  mail: { title: "邮件往来有多对称", tab: "双向往来" },
  landscape: { title: "Agent 的活跃与行为构成", tab: "行为分布" },
  chord: { title: "组织邮件关系", tab: "邮件弦图" },
  agents: { title: "Agent 行为花瓣", tab: "行为花瓣" },
  shifts: { title: "运行差分谱", tab: "条件偏移" },
  petals: { title: "工作流基准对照", tab: "花瓣" },
  radar: { title: "工作流基准对照", tab: "雷达" },
};

const chapterFor = (view: View) =>
  chapters.find((chapter) => chapter.views.some((id) => id === view)) ?? chapters[0];

function locationView(): View {
  const value = new URLSearchParams(window.location.search).get("view");

  return value && Object.hasOwn(views, value) ? (value as View) : chapters[0].views[0];
}

function viewHref(view: View) {
  const url = new URL(window.location.href);
  url.searchParams.set("view", view);
  url.hash = "";

  return `${url.pathname}${url.search}`;
}

export default function Exhibit() {
  const [view, setView] = useState(locationView);

  const [visited, setVisited] = useState<ReadonlySet<View>>(() => new Set([locationView()]));

  const chapter = chapterFor(view);

  useEffect(() => {
    const sync = () => {
      const next = locationView();
      setView(next);
      setVisited((previous) => new Set([...previous, next]));
    };

    window.addEventListener("popstate", sync);

    return () => window.removeEventListener("popstate", sync);
  }, []);

  function select(next: View) {
    if (next === view) {
      return;
    }
    window.history.pushState(null, "", viewHref(next));
    window.scrollTo(0, 0);
    setView(next);
    setVisited((previous) => new Set([...previous, next]));
  }

  function follow(event: MouseEvent<HTMLAnchorElement>, next: View) {
    if (
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey
    ) {
      event.preventDefault();
      select(next);
    }
  }

  const nextChapter = chapters[(chapters.indexOf(chapter) + 1) % chapters.length];

  return (
    <div className="exhibit">
      <header className="ex-masthead">
        <a
          className="ex-brand"
          href={viewHref(chapters[0].views[0])}
          onClick={(event) => follow(event, chapters[0].views[0])}
        >
          <Orbit
            size={28}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>
            <strong>追踪异常</strong>
            <span>多智能体系统 · VAST 2026</span>
          </span>
        </a>
        <nav
          className="ex-chapters"
          aria-label="展览章节"
        >
          {chapters.map((item) => (
            <a
              key={item.id}
              href={viewHref(item.views[0])}
              onClick={(event) => follow(event, item.views[0])}
              aria-current={item === chapter ? "location" : undefined}
            >
              {item.name}
            </a>
          ))}
        </nav>
        <div className="ex-masthead-tools">
          <ThemeSelect />
          <a
            className="ex-workspace"
            href={`?${chapter.dataset.toLowerCase()}=reference`}
            aria-label="进入调查工作区"
          >
            <span className="ex-workspace-prefix">调查</span>工作区
            <ArrowUpRight
              size={16}
              aria-hidden="true"
            />
          </a>
        </div>
      </header>

      <main className="ex-main">
        <div className="ex-heading">
          <div>
            <div className="ex-chapter-label">
              {chapter.name} <span /> {chapter.dataset}
            </div>
            <h1>{views[view].title}</h1>
          </div>
          <nav
            className="ex-view-tabs"
            aria-label={`${chapter.name}视图`}
          >
            {chapter.views.map((id) => (
              <a
                key={id}
                href={viewHref(id)}
                onClick={(event) => follow(event, id)}
                aria-current={id === view ? "page" : undefined}
              >
                {views[id].tab}
              </a>
            ))}
          </nav>
        </div>

        {chapters
          .filter((item) => item.views.some((id) => visited.has(id)))
          .map((item) => (
            <section
              key={item.id}
              hidden={item !== chapter}
              aria-label={`${item.name}主图`}
            >
              <ChapterChart
                chapter={item}
                view={item === chapter ? view : item.views[0]}
                visited={visited}
                select={select}
              />
            </section>
          ))}

        <footer className="ex-footer">
          <a
            href={viewHref(nextChapter.views[0])}
            onClick={(event) => follow(event, nextChapter.views[0])}
          >
            {chapter.id === "reproduce" ? "回到发现" : `下一章 · ${nextChapter.name}`}
            <ArrowDownRight
              size={17}
              aria-hidden="true"
            />
          </a>
        </footer>
      </main>
    </div>
  );
}

interface ChartNavigation {
  view: View;
  visited: ReadonlySet<View>;
  select: (view: View) => void;
}

function ChapterChart({ chapter, ...navigation }: ChartNavigation & { chapter: Chapter }) {
  const request = useRequest(chapter.id, (signal) =>
    getJson<DiscoverData | TraceData | ReproduceData>(
      `/api/exhibit/${chapter.id}`,
      undefined,
      signal,
    ),
  );

  const data = request.data;

  if (!data) {
    return (
      <div
        className="ex-stage ex-stage-message"
        role={request.error ? "alert" : "status"}
      >
        {request.error ? (
          <>
            {request.error} <button onClick={request.reload}>重试</button>
          </>
        ) : (
          "正在载入图表…"
        )}
      </div>
    );
  }
  if (chapter.id === "discover" && "messages" in data) {
    return (
      <DiscoverViews
        data={data}
        {...navigation}
      />
    );
  }
  if (chapter.id === "trace" && "people" in data) {
    return (
      <TraceViews
        data={data}
        {...navigation}
      />
    );
  }

  return "runs" in data ? (
    <ReproduceViews
      data={data}
      {...navigation}
    />
  ) : null;
}

function DiscoverViews({ data, view, visited, select }: ChartNavigation & { data: DiscoverData }) {
  const [riverTarget, setRiverTarget] = useState<RiverTarget | null>(null);

  return (
    <>
      {visited.has("disclosure") && (
        <div hidden={view !== "disclosure"}>
          <Disclosure
            data={data}
            showRiver={(target) => {
              setRiverTarget(target);
              select("river");
            }}
          />
        </div>
      )}
      {(visited.has("river") || visited.has("roles")) && (
        <div hidden={view === "disclosure"}>
          <Discover
            data={data}
            view={view}
            riverTarget={riverTarget}
            showRiver={() => select("river")}
          />
        </div>
      )}
    </>
  );
}

function TraceViews({ data, view, visited }: ChartNavigation & { data: TraceData }) {
  const [agentState, setAgentState] = useState<AgentViewState>({
    range: ["", ""],
    slots: ["", ""],
  });

  const [mail, setMail] = useState<MailViewState>({ mode: "department", direction: null });

  return (
    <>
      {visited.has("mail") && (
        <div hidden={view !== "mail"}>
          <MailExchange
            data={data}
            state={mail}
            onChange={setMail}
          />
        </div>
      )}
      {visited.has("chord") && (
        <Trace
          data={data}
          view={view}
          state={mail}
          onChange={setMail}
        />
      )}
      {visited.has("landscape") && (
        <div hidden={view !== "landscape"}>
          <AgentLandscape
            agents={data.agents}
            state={agentState}
            setState={setAgentState}
          />
        </div>
      )}
      {visited.has("agents") && (
        <div hidden={view !== "agents"}>
          <AgentMatrix
            agents={data.agents}
            state={agentState}
            setState={setAgentState}
          />
        </div>
      )}
    </>
  );
}

function ReproduceViews({ data, view, visited }: ChartNavigation & { data: ReproduceData }) {
  const pairs = matchedRuns(data);
  const [selection, selectRun] = useState(() => initialRunSelection(pairs, view === "shifts"));
  const [evidence, setEvidence] = useState(false);
  const pair = pairs.find(({ current }) => current.id === selection.pairId) ?? pairs[0];
  if (!pair) {
    return <div className="ex-stage ex-stage-message">没有可比较的配对运行。</div>;
  }

  const state = {
    pairs,
    pair,
    axis: selection.axis,
    onSelect: selectRun,
    showEvidence: () => setEvidence(true),
  };

  return (
    <>
      {visited.has("shifts") && (
        <div hidden={view !== "shifts"}>
          <RunShifts {...state} />
        </div>
      )}
      {(visited.has("petals") || visited.has("radar")) && (
        <div hidden={view === "shifts"}>
          <Reproduce
            {...state}
            data={data}
            view={view}
          />
        </div>
      )}
      {evidence && (
        <RunMetricEvidence
          pair={pair}
          axis={selection.axis}
          close={() => setEvidence(false)}
        />
      )}
    </>
  );
}
