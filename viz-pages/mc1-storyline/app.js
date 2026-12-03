/* global d3 */

(() => {
  "use strict";

  const DATA = window.MC1_STORYLINE;
  const shell = document.getElementById("chart-shell");
  const svgRoot = document.getElementById("chart");
  const popover = document.getElementById("popover");
  const hoverCard = document.getElementById("hover-card");

  if (!DATA) {
    shell.innerHTML =
      '<p style="padding:24px;color:#ffb1a6">缺少 data.js。请先运行 python3 build_data.py。</p>';
    return;
  }

  const SVG = d3.select(svgRoot);
  const agents = DATA.agents;
  const agentById = new Map(agents.map((agent) => [agent.id, agent]));
  const messages = DATA.messages;
  const messageById = new Map(messages.map((message) => [message.id, message]));
  const regularRounds = DATA.rounds.filter((round) => !round.crisis);
  const crisisRounds = DATA.rounds.filter((round) => round.crisis);
  const leakMessage = messageById.get(DATA.meta.leak.messageId);

  const state = {
    activeAgent: null,
    selectedId: null,
    arcs: true,
    view: "global",
    layout: null,
    lastFocus: null,
  };

  const INTERNAL_LABEL = {
    reacting: "即时反应",
    rationalizing: "自我说服",
    deliberating: "权衡斟酌",
  };
  const INTERNAL_COLOR = {
    reacting: "#ff6fa5",
    rationalizing: "#ff8a5c",
    deliberating: "#ffb15c",
  };
  const CHANNEL_LABEL = {
    comms_huddle: "Comms Huddle",
    one_on_one_chat: "一对一",
    side_huddle: "Side Huddle",
    personal_post: "个人动态",
    official_post: "官方动态",
    anonymous_post: "匿名帖",
  };
  const CONFLICT_WORDS =
    /\b(but|however|yet|despite|although|though|cannot|can't|must not|avoid|risk|concern|delay|hide|secret|leak|off the record|quiet|careful|not yet|hold|wait|panic|unusual|vague|danger|dangerous)\b/gi;

  const minuteGroups = d3.group(messages, (message) => message.minuteKey);
  const microOffset = new Map();
  for (const group of minuteGroups.values()) {
    const sorted = [...group].sort((a, b) => a.id.localeCompare(b.id));
    const step = Math.min(1.15, 8 / Math.max(1, sorted.length));
    sorted.forEach((message, index) => {
      microOffset.set(message.id, (index - (sorted.length - 1) / 2) * step);
    });
  }

  const messageCountByAgent = d3.rollup(
    messages,
    (list) => list.length,
    (message) => message.agent,
  );

  // Replace this function to plug in another divergence proxy.
  function computeDivergenceScore(message) {
    const contentSentiment = message.sentiment?.content;
    const internalSentiments = message.internal
      .map((item) => message.sentiment?.[item.type])
      .filter((value) => typeof value === "number");

    if (typeof contentSentiment === "number" && internalSentiments.length > 0) {
      const internalMean = d3.mean(internalSentiments);
      const score = Math.min(
        1,
        0.18 + (Math.abs(internalMean - contentSentiment) / 2) * 0.82,
      );

      return {
        score,
        offset: 14 + score * 20,
        method: "sentiment-gap",
      };
    }

    const internalText = message.internal.map((item) => item.text).join(" ");
    const ratio =
      internalText.length /
      Math.max(1, internalText.length + (message.content?.length || 0));
    const conflicts = (internalText.match(CONFLICT_WORDS) || []).length;
    const score = Math.min(
      1,
      0.14 + ratio * 0.56 + Math.min(0.3, conflicts * 0.045),
    );

    return {
      score,
      offset: 14 + score * 20,
      method: "length-conflict",
    };
  }

  window.computeDivergenceScore = computeDivergenceScore;

  function hashString(value) {
    let hash = 2166136261;
    for (const char of String(value)) {
      hash ^= char.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function dayOrdinal(date) {
    const [year, month, day] = date.split("-").map(Number);

    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  }

  function formatRecipients(message) {
    const values = message.recipients?.length
      ? message.recipients
      : message.recipientsRaw?.length
        ? message.recipientsRaw
        : [];
    if (!values.length) {
      return "无明确收件人";
    }

    return values
      .map((value) => {
        if (value === "ALL") {
          return "ALL";
        }
        const id = value.replace(/^MC1:agent:/, "");

        return agentById.get(id)?.short ?? id.replaceAll("_", " ");
      })
      .join("、");
  }

  function channelLabel(channel) {
    return CHANNEL_LABEL[channel] ?? channel;
  }

  function shortAgent(agentId) {
    return agentById.get(agentId)?.short ?? agentId.replaceAll("_", " ");
  }

  function layoutFor() {
    const width = Math.max(720, shell.clientWidth);
    const height = Math.max(560, shell.clientHeight);
    const compact = width < 980;
    const usable = height - 8;
    const contextH = usable * 0.12;
    const upperH = usable * 0.1;
    const mainH = usable * 0.68;
    const lowerH = usable * 0.1;
    const contextTop = 4;
    const contextBottom = contextTop + contextH;
    const upperTop = contextBottom;
    const upperBottom = upperTop + upperH;
    const mainTop = upperBottom;
    const mainBottom = mainTop + mainH;
    const lowerTop = mainBottom;
    const lowerBottom = Math.min(height - 4, lowerTop + lowerH);
    const plotLeft = compact ? 86 : 126;
    const rightGutter = compact ? 0 : 64;
    const plotRight = width - (compact ? 10 : 18 + rightGutter);
    const plotWidth = plotRight - plotLeft;
    const regularWidth = state.view === "global" ? plotWidth * 0.35 : 0;
    const breakX = plotLeft + regularWidth;
    const regularRight = state.view === "global" ? breakX - 7 : plotLeft;
    const crisisLeft = state.view === "global" ? breakX + 7 : plotLeft;
    const crisisRight = plotRight;
    const crisisWidth = crisisRight - crisisLeft;
    const centerY = mainTop + mainH / 2;
    const spacing = Math.min(compact ? 42 : 60, (mainH - 46) / 7.5);

    return {
      width,
      height,
      compact,
      contextTop,
      contextBottom,
      contextH,
      upperTop,
      upperBottom,
      upperH,
      mainTop,
      mainBottom,
      mainH,
      lowerTop,
      lowerBottom,
      lowerH,
      plotLeft,
      plotRight,
      rightGutter,
      plotWidth,
      breakX,
      regularWidth,
      regularRight,
      crisisLeft,
      crisisRight,
      crisisWidth,
      centerY,
      spacing,
      regularSlotWidth:
        state.view === "global"
          ? (regularRight - plotLeft) / regularRounds.length
          : 0,
      crisisStart: 9 * 60,
      crisisEnd: 19 * 60,
    };
  }

  function makeX(layout) {
    const regularSlot = new Map();
    regularRounds.forEach((round, index) => {
      const start = layout.plotLeft + index * layout.regularSlotWidth;
      regularSlot.set(round.index, {
        start: start + 1.5,
        end: start + layout.regularSlotWidth - 1.5,
        center: start + layout.regularSlotWidth / 2,
      });
    });

    const crisisX = (minutes) =>
      layout.crisisLeft +
      ((minutes - layout.crisisStart) / (layout.crisisEnd - layout.crisisStart)) *
        layout.crisisWidth;

    const regularMinuteX = (roundIndex, minuteInHour) => {
      const slot = regularSlot.get(roundIndex);
      if (!slot) {
        return layout.plotLeft;
      }

      return slot.start + (minuteInHour / 60) * (slot.end - slot.start);
    };

    const message = (item) => {
      if (!item) {
        return undefined;
      }
      if (state.view === "crisis" && item.date !== "2046-06-05") {
        return undefined;
      }
      if (item.date === "2046-06-05") {
        return crisisX(item.minutes) + (microOffset.get(item.id) || 0);
      }

      return (
        regularMinuteX(item.roundIndex, item.minutes % 60) +
        (microOffset.get(item.id) || 0)
      );
    };

    const round = (item) => {
      if (!item) {
        return undefined;
      }
      if (state.view === "crisis" && !item.crisis) {
        return undefined;
      }
      if (item.crisis) {
        return crisisX(item.minutes + 30);
      }
      const slot = regularSlot.get(item.index);

      return slot ? slot.center : undefined;
    };

    const marker = (item) => {
      if (state.view === "crisis" && item.date !== "2046-06-05") {
        return undefined;
      }
      if (item.date === "2046-06-05") {
        return crisisX(item.minutes);
      }
      const roundItem = regularRounds.find((row) => row.date === item.date);
      if (!roundItem) {
        return layout.plotLeft;
      }

      return regularMinuteX(roundItem.index, item.minutes % 60);
    };

    return {
      regularSlot,
      crisisX,
      regularMinuteX,
      message,
      round,
      marker,
      embargo: crisisX(DATA.meta.embargo.minutes),
    };
  }

  function sliceKeyForMessage(message) {
    if (message.date === "2046-06-05") {
      const bucket = Math.floor((message.minutes - 9 * 60) / 30);

      return `c${clamp(bucket, 0, 19)}`;
    }

    return `r${message.roundIndex}`;
  }

  function buildSlices(layout, x) {
    const slices = [];

    if (state.view === "global") {
      regularRounds.forEach((round, index) => {
        const slot = x.regularSlot.get(round.index);
        slices.push({
          key: `r${round.index}`,
          kind: "regular",
          order: index,
          round,
          startX: slot.start,
          endX: slot.end,
          x: slot.center,
        });
      });
    }

    for (let index = 0; index < 20; index += 1) {
      const startMin = 9 * 60 + index * 30;
      const endMin = startMin + 30;
      slices.push({
        key: `c${index}`,
        kind: "crisis",
        order: index,
        startMin,
        endMin,
        startX: x.crisisX(startMin),
        endX: x.crisisX(endMin),
        x: x.crisisX(startMin + 15),
        label: `${String(Math.floor(startMin / 60)).padStart(2, "0")}:${String(
          startMin % 60,
        ).padStart(2, "0")}`,
      });
    }

    return slices;
  }

  function absenceOffset(agent) {
    const index = agents.findIndex((item) => item.id === agent.id);
    const side = index % 2 === 0 ? -1 : 1;
    const lane = Math.floor(index / 2);

    return side * (3.22 + lane * 0.22);
  }

  function buildSliceStats(slices, layout, x) {
    const sliceByKey = new Map(slices.map((slice) => [slice.key, slice]));
    const messagesBySlice = new Map(slices.map((slice) => [slice.key, []]));
    const arcsBySlice = new Map(slices.map((slice) => [slice.key, []]));

    for (const message of messages) {
      const key = sliceKeyForMessage(message);
      if (messagesBySlice.has(key)) {
        messagesBySlice.get(key).push(message);
      }
    }
    for (const arc of DATA.arcs) {
      const source = messageById.get(arc.sourceId);
      if (!source) {
        continue;
      }
      const key = sliceKeyForMessage(source);
      if (arcsBySlice.has(key)) {
        arcsBySlice.get(key).push(arc);
      }
    }

    const previousY = new Map(
      agents.map((agent) => [agent.id, layout.centerY]),
    );
    const previousActive = new Set();
    const stats = [];
    const byKey = new Map();

    for (const slice of slices) {
      const sliceMessages = messagesBySlice.get(slice.key) || [];
      const perAgent = new Map(
        agents.map((agent) => [
          agent.id,
          { count: 0, privateCount: 0, weight: 0 },
        ]),
      );
      const channels = new Map();

      for (const message of sliceMessages) {
        const item = perAgent.get(message.agent);
        if (!item) {
          continue;
        }
        item.count += 1;
        item.weight += 1;
        if (
          message.channel === "side_huddle" ||
          message.channel === "one_on_one_chat"
        ) {
          item.privateCount += 1;
        }
        if (!channels.has(message.channel)) {
          channels.set(message.channel, new Map());
        }
        const channel = channels.get(message.channel);
        channel.set(message.agent, (channel.get(message.agent) || 0) + 1);
      }

      const connections = new Map(
        agents.map((agent) => [agent.id, new Set()]),
      );

      // Same-channel co-presence: a conversation cluster gets more gravity.
      for (const channel of channels.values()) {
        const entries = [...channel.entries()];
        for (let i = 0; i < entries.length; i += 1) {
          for (let j = i + 1; j < entries.length; j += 1) {
            const [agentA, countA] = entries[i];
            const [agentB, countB] = entries[j];
            const weight = Math.min(countA, countB) * 0.26;
            perAgent.get(agentA).weight += weight;
            perAgent.get(agentB).weight += weight;
            connections.get(agentA).add(agentB);
            connections.get(agentB).add(agentA);
          }
        }
      }

      for (const arc of arcsBySlice.get(slice.key) || []) {
        if (perAgent.has(arc.sourceAgent)) {
          perAgent.get(arc.sourceAgent).weight += 1.1;
        }
        if (perAgent.has(arc.targetAgent)) {
          perAgent.get(arc.targetAgent).weight += 0.9;
        }
        if (connections.has(arc.sourceAgent)) {
          connections.get(arc.sourceAgent).add(arc.targetAgent);
        }
        if (connections.has(arc.targetAgent)) {
          connections.get(arc.targetAgent).add(arc.sourceAgent);
        }
      }

      for (const message of sliceMessages) {
        for (const recipient of message.recipients || []) {
          if (!perAgent.has(recipient)) {
            continue;
          }
          perAgent.get(message.agent).weight += 0.42;
          perAgent.get(recipient).weight += 0.52;
          connections.get(message.agent)?.add(recipient);
          connections.get(recipient)?.add(message.agent);
        }
      }

      const barycenter = (agent) => {
        const linked = [...(connections.get(agent.id) || [])]
          .map((id) => previousY.get(id))
          .filter((value) => typeof value === "number");
        const own = previousY.get(agent.id);

        return linked.length
          ? d3.mean([own, ...linked])
          : own;
      };

      const active = agents
        .filter((agent) => perAgent.get(agent.id).count > 0)
        .sort((a, b) => {
          const weightDiff =
            perAgent.get(b.id).weight - perAgent.get(a.id).weight;
          if (Math.abs(weightDiff) > 0.001) {
            return weightDiff;
          }
          const baryDiff = barycenter(a) - barycenter(b);
          if (Math.abs(baryDiff) > 0.001) {
            return baryDiff;
          }

          return a.id.localeCompare(b.id);
        });

      const y = new Map();
      const half = new Map();
      const maxCount = Math.max(
        1,
        ...agents.map((agent) => perAgent.get(agent.id).count),
      );

      // Keep the busiest conversation at the center, but preserve the previous
      // above/below side of every other agent. Barycenters decide that side;
      // this is the main anti-crossing rule between adjacent slices.
      if (active.length > 0) {
        const centerAgent = active[0];
        const others = active.slice(1).map((agent) => ({
          agent,
          bary: barycenter(agent),
        }));
        const privateRank = (item) =>
          perAgent.get(item.agent.id).privateCount > 0 ? 0 : 1;
        const above = others
          .filter((item) => item.bary < layout.centerY)
          .sort(
            (a, b) => privateRank(a) - privateRank(b) || b.bary - a.bary,
          );
        const below = others
          .filter((item) => item.bary >= layout.centerY)
          .sort(
            (a, b) => privateRank(a) - privateRank(b) || a.bary - b.bary,
          );
        const usedOffsets = new Set([0]);
        const offsets = new Map([[centerAgent.id, 0]]);
        const place = (item, preferredSign) => {
          const candidates =
            preferredSign < 0 ? [-1, -2, -3, 1, 2, 3] : [1, 2, 3, -1, -2, -3];
          for (const offset of candidates) {
            if (!usedOffsets.has(offset)) {
              usedOffsets.add(offset);
              offsets.set(item.agent.id, offset);

              return;
            }
          }
        };
        above.forEach((item) => place(item, -1));
        below.forEach((item) => place(item, 1));

        for (const agent of active) {
          const offset = offsets.get(agent.id) ?? 0;
          const rawY = layout.centerY + offset * layout.spacing;
          const previous = previousY.get(agent.id);
          const smoothed =
            previousActive.has(agent.id) && typeof previous === "number"
              ? previous * 0.5 + rawY * 0.5
              : rawY;
          y.set(
            agent.id,
            clamp(
              smoothed,
              layout.centerY - 3.3 * layout.spacing,
              layout.centerY + 3.3 * layout.spacing,
            ),
          );
          const count = perAgent.get(agent.id).count;
          half.set(
            agent.id,
            2.3 + 6.6 * Math.sqrt(count / maxCount) + (offset === 0 ? 0.5 : 0),
          );
        }
      }

      for (const agent of agents) {
        if (!active.includes(agent)) {
          y.set(
            agent.id,
            layout.centerY + absenceOffset(agent) * layout.spacing,
          );
          half.set(agent.id, 0);
        }
      }

      const row = {
        slice,
        perAgent,
        y,
        half,
        active,
        messages: sliceMessages,
      };
      stats.push(row);
      byKey.set(slice.key, row);
      previousActive.clear();
      for (const agent of agents) {
        previousY.set(agent.id, y.get(agent.id));
        if (active.includes(agent)) {
          previousActive.add(agent.id);
        }
      }
    }

    return { stats, byKey, sliceByKey };
  }

  function yAt(message, statsByKey, layout) {
    const slice = statsByKey.get(sliceKeyForMessage(message));
    if (!slice) {
      return layout.centerY;
    }

    return slice.y.get(message.agent) ?? layout.centerY;
  }

  function drawDefs() {
    const defs = SVG.append("defs");
    const glow = defs
      .append("filter")
      .attr("id", "soft-glow")
      .attr("x", "-50%")
      .attr("y", "-50%")
      .attr("width", "200%")
      .attr("height", "200%");
    glow
      .append("feGaussianBlur")
      .attr("stdDeviation", "2.4")
      .attr("result", "blur");
    const merge = glow.append("feMerge");
    merge.append("feMergeNode").attr("in", "blur");
    merge.append("feMergeNode").attr("in", "SourceGraphic");
  }

  function drawContext(layout, x, visibleStats) {
    const layer = SVG.append("g").attr("class", "context-strip");
    const rounds =
      state.view === "global" ? DATA.rounds : DATA.rounds.filter((round) => round.crisis);
    const bandTop = layout.contextTop + 16;
    const bandHeight = 15;
    const marketTop = layout.contextTop + 35;
    const marketBottom = layout.contextBottom - 44;

    rounds.forEach((round, index) => {
      const start = round.crisis
        ? x.crisisX(round.minutes)
        : x.regularSlot.get(round.index)?.start;
      const end = round.crisis
        ? x.crisisX(round.minutes + 60)
        : x.regularSlot.get(round.index)?.end;
      if (start === undefined || end === undefined) {
        return;
      }
      const crisis = round.crisis;
      layer
        .append("rect")
        .attr("x", start)
        .attr("y", bandTop)
        .attr("width", Math.max(0, end - start - 1))
        .attr("height", bandHeight)
        .attr("fill", crisis ? "#2a1d24" : index % 2 ? "#0e1c23" : "#112129")
        .attr("opacity", crisis ? 0.92 : 0.82)
        .append("title")
        .text(
          `${round.timestamp} · ${round.messageCount} 条 · ${round.headline || ""}`,
        );

      if (!layout.compact || crisis || index % 2 === 0) {
        layer
          .append("text")
          .attr("x", (start + end) / 2)
          .attr("y", layout.contextTop + 12)
          .attr("text-anchor", "middle")
          .attr("fill", crisis ? "#b9848b" : "#789198")
          .attr("font-size", crisis ? 9.2 : 8.8)
          .attr("font-family", "ui-monospace, SFMono-Regular, Consolas, monospace")
          .text(crisis ? round.clock : round.date.slice(5));
      }
    });

    // Market line uses the source-snapshot points as solid, other statuses dashed.
    const marketPoints = DATA.market
      .map((point) => ({
        ...point,
        x: x.round(DATA.rounds[point.round]),
      }))
      .filter((point) => point.x !== undefined && point.price != null);

    if (marketPoints.length) {
      const prices = marketPoints.map((point) => point.price);
      const priceScale = d3
        .scaleLinear()
        .domain([Math.min(...prices) - 0.8, Math.max(...prices) + 0.8])
        .range([marketBottom, marketTop]);
      const line = d3
        .line()
        .x((point) => point.x)
        .y((point) => priceScale(point.price));

      layer
        .append("line")
        .attr("x1", layout.plotLeft)
        .attr("x2", layout.plotRight)
        .attr("y1", marketBottom)
        .attr("y2", marketBottom)
        .attr("stroke", "#29434a")
        .attr("stroke-width", 0.7)
        .attr("opacity", 0.7);

      for (let index = 1; index < marketPoints.length; index += 1) {
        const previous = marketPoints[index - 1];
        const current = marketPoints[index];
        const solid =
          previous.priceStatus === "source_snapshot" &&
          current.priceStatus === "source_snapshot";
        layer
          .append("path")
          .attr("d", line([previous, current]))
          .attr("fill", "none")
          .attr("stroke", solid ? "#8be6f0" : "#c09a7a")
          .attr("stroke-width", solid ? 1.55 : 1.05)
          .attr("stroke-dasharray", solid ? null : "2 3")
          .attr("opacity", solid ? 0.95 : 0.72);
      }

      marketPoints.forEach((point) => {
        const solid = point.priceStatus === "source_snapshot";
        layer
          .append("circle")
          .attr("cx", point.x)
          .attr("cy", priceScale(point.price))
          .attr("r", solid ? 2.9 : 2.5)
          .attr("fill", solid ? "#8be6f0" : "#0b181e")
          .attr("stroke", solid ? "#d3ffff" : "#c09a7a")
          .attr("stroke-width", solid ? 0.7 : 1.1)
          .attr("opacity", 0.98)
          .append("title")
          .text(
            `${point.clock} · ${point.priceStatus} · ${point.price.toFixed(1)} · 情绪 ${point.sentimentLabel}`,
          );
      });
    }

    layer
      .append("text")
      .attr("x", layout.plotLeft - 10)
      .attr("y", marketTop + 5)
      .attr("text-anchor", "end")
      .attr("fill", "#617d83")
      .attr("font-size", 8.2)
      .text("股价");

    // Event markers: thin vertical lines plus compact, decluttered labels.
    const visibleMarkers = DATA.markers.filter(
      (marker) => state.view === "global" || marker.date === "2046-06-05",
    );
    const markerLayer = layer.append("g").attr("class", "markers");
    const labelRows = [
      layout.contextBottom - 6,
      layout.contextBottom - 17,
      layout.contextBottom - 28,
      layout.contextBottom - 39,
    ];
    const rowIntervals = labelRows.map(() => []);

    visibleMarkers.forEach((marker) => {
      const markerX = x.marker(marker);
      if (markerX === undefined) {
        return;
      }
      const color =
        marker.kind === "external_pressure"
          ? "#ff9b74"
          : marker.kind === "decision"
            ? "#ffd37a"
            : marker.kind === "result"
              ? "#ff6570"
              : "#9bd7c1";

      markerLayer
        .append("line")
        .attr("x1", markerX)
        .attr("x2", markerX)
        .attr("y1", layout.contextTop + 24)
        .attr("y2", layout.contextBottom - 44)
        .attr("stroke", color)
        .attr("stroke-width", 0.8)
        .attr("opacity", 0.48)
        .attr("stroke-dasharray", marker.curated ? "1 3" : null);

      markerLayer
        .append("path")
        .attr(
          "d",
          `M${markerX},${layout.contextTop + 22}l3.2,4 -3.2,4 -3.2,-4Z`,
        )
        .attr("fill", color)
        .attr("opacity", 0.9);

      const anchor = markerX > layout.plotRight - 140 ? "end" : "start";
      const textX = anchor === "end" ? markerX - 4 : markerX + 4;
      const labelWidth =
        [...marker.short].reduce(
          (sum, char) => sum + (char.charCodeAt(0) > 255 ? 7 : 4.8),
          0,
        ) + 6;
      const interval =
        anchor === "end"
          ? [textX - labelWidth, textX]
          : [textX, textX + labelWidth];
      let row = -1;
      for (let index = 0; index < labelRows.length; index += 1) {
        const free = rowIntervals[index].every(
          ([left, right]) => interval[1] + 4 < left || interval[0] - 4 > right,
        );
        if (free) {
          row = index;
          rowIntervals[index].push(interval);
          break;
        }
      }
      if (row === -1) {
        row = labelRows.length - 1;
        rowIntervals[row].push(interval);
      }
      const labelY = labelRows[row];

      markerLayer
        .append("line")
        .attr("x1", markerX)
        .attr("x2", markerX)
        .attr("y1", layout.contextBottom - 44)
        .attr("y2", labelY - 7)
        .attr("stroke", color)
        .attr("stroke-width", 0.55)
        .attr("opacity", 0.3);

      const label = markerLayer
        .append("text")
        .attr("x", textX)
        .attr("y", labelY)
        .attr("text-anchor", anchor)
        .attr("fill", color)
        .attr("font-size", 8.5)
        .attr("paint-order", "stroke")
        .attr("stroke", "#081116")
        .attr("stroke-width", 2.6)
        .text(marker.short);
      label
        .append("title")
        .text(`${marker.label} · 人工整理 / Curated · ${marker.timestamp}`);
    });

    // Explicit curated chip; the same statement is repeated in the footer.
    const chip = layer
      .append("g")
      .attr("transform", `translate(${layout.plotLeft + 8},${layout.mainTop + 6})`);
    chip
      .append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", 126)
      .attr("height", 16)
      .attr("rx", 4)
      .attr("fill", "#122229")
      .attr("stroke", "#3f5d5e")
      .attr("opacity", 0.9);
    chip
      .append("text")
      .attr("x", 7)
      .attr("y", 11)
      .attr("fill", "#9fc0bd")
      .attr("font-size", 8.5)
      .text("事件标记 · 人工整理 / Curated");

    return visibleStats;
  }

  function drawCorridorLabels(layout, visibleArcs) {
    const futureCount = visibleArcs.filter(
      (arc) => arc.kind === "future_reference",
    ).length;
    const validCount = visibleArcs.filter((arc) => arc.kind === "valid_reply").length;
    const suffix = state.arcs ? "" : " · 已隐藏";

    SVG.append("text")
      .attr("x", layout.plotLeft + 2)
      .attr("y", layout.upperTop + 12)
      .attr("fill", "#ff9b74")
      .attr("font-size", 9.5)
      .attr("font-weight", 600)
      .attr("paint-order", "stroke")
      .attr("stroke", "#081116")
      .attr("stroke-width", 3)
      .text(`逆时引用 · future_reference ${futureCount}${suffix}`);

    SVG.append("text")
      .attr("x", layout.plotLeft + 2)
      .attr("y", layout.lowerTop + 12)
      .attr("fill", "#88a4b5")
      .attr("font-size", 9.5)
      .attr("font-weight", 600)
      .attr("paint-order", "stroke")
      .attr("stroke", "#081116")
      .attr("stroke-width", 3)
      .text(`有效回复 · valid_reply ${validCount}${suffix}`);

    SVG.append("text")
      .attr("x", layout.plotRight - 2)
      .attr("y", layout.upperTop + 12)
      .attr("text-anchor", "end")
      .attr("fill", "#526f75")
      .attr("font-size", 8.2)
      .text("上走廊 · 默认淡显");

    SVG.append("text")
      .attr("x", layout.plotRight - 2)
      .attr("y", layout.lowerTop + 12)
      .attr("text-anchor", "end")
      .attr("fill", "#526f75")
      .attr("font-size", 8.2)
      .text(
        layout.compact
          ? `未绘弧 ${DATA.stats.unresolvedText} / ${DATA.stats.emptyReference}`
          : `下走廊 · 未绘弧 unresolved ${DATA.stats.unresolvedText} / empty ${DATA.stats.emptyReference}`,
      );
  }

  function drawGrid(layout, x) {
    const grid = SVG.append("g").attr("class", "grid");
    const rounds =
      state.view === "global" ? DATA.rounds : DATA.rounds.filter((round) => round.crisis);

    rounds.forEach((round) => {
      const start = round.crisis
        ? x.crisisX(round.minutes)
        : x.regularSlot.get(round.index)?.start;
      if (start === undefined) {
        return;
      }
      grid
        .append("line")
        .attr("x1", start)
        .attr("x2", start)
        .attr("y1", layout.mainTop)
        .attr("y2", layout.mainBottom)
        .attr("stroke", "#1a2c33")
        .attr("stroke-width", 0.6)
        .attr("opacity", 0.55);
    });

    if (state.view === "global") {
      regularRounds.forEach((round, index) => {
        if (index === 0) {
          return;
        }
        const previous = regularRounds[index - 1];
        if (dayOrdinal(round.date) - dayOrdinal(previous.date) <= 1) {
          return;
        }
        const slot = x.regularSlot.get(round.index);
        if (!slot) {
          return;
        }
        const breakStart = slot.start;
        grid
          .append("path")
          .attr(
            "d",
            `M${breakStart - 3},${layout.mainTop + 7}l3,5 M${breakStart + 2},${layout.mainTop + 7}l3,5`,
          )
          .attr("stroke", "#6f898b")
          .attr("stroke-width", 0.9)
          .attr("opacity", 0.62)
          .append("title")
          .text(`跳日断口 · ${previous.date} → ${round.date}`);
      });
    }

    grid
      .append("line")
      .attr("x1", layout.plotLeft)
      .attr("x2", layout.plotRight)
      .attr("y1", layout.centerY)
      .attr("y2", layout.centerY)
      .attr("stroke", "#244047")
      .attr("stroke-width", 0.7)
      .attr("stroke-dasharray", "2 6")
      .attr("opacity", 0.5);

    grid
      .append("rect")
      .attr("x", layout.plotLeft)
      .attr("y", layout.mainTop)
      .attr("width", layout.plotWidth)
      .attr("height", layout.mainH)
      .attr("fill", "none")
      .attr("stroke", "#233a41")
      .attr("stroke-width", 0.8)
      .attr("opacity", 0.8);

    if (state.view === "global") {
      grid
        .append("line")
        .attr("x1", layout.breakX)
        .attr("x2", layout.breakX)
        .attr("y1", layout.contextTop)
        .attr("y2", layout.lowerBottom)
        .attr("stroke", "#486267")
        .attr("stroke-width", 0.8)
        .attr("stroke-dasharray", "2 4")
        .attr("opacity", 0.55);

      const slash = grid
        .append("g")
        .attr("transform", `translate(${layout.breakX},${layout.mainTop + 23})`);
      slash
        .append("path")
        .attr("d", "M-8,-9L-1,9")
        .attr("stroke", "#b2cacb")
        .attr("stroke-width", 1.6);
      slash
        .append("path")
        .attr("d", "M0,-9L7,9")
        .attr("stroke", "#b2cacb")
        .attr("stroke-width", 1.6);
      slash
        .append("text")
        .attr("x", 12)
        .attr("y", 4)
        .attr("fill", "#8aa4a5")
        .attr("font-size", 9)
        .text("// 危机爆发期时间轴放大");
    } else {
      grid
        .append("text")
        .attr("x", layout.plotLeft + 12)
        .attr("y", layout.mainTop + 22)
        .attr("fill", "#6e8a8b")
        .attr("font-size", 9)
        .text("6/5 连续分钟轴 · 09:00–19:00");
    }
  }

  function drawArcs(layout, x, visibleArcs) {
    if (!state.arcs) {
      return;
    }
    const layer = SVG.append("g").attr("class", "arc-layer");

    visibleArcs.forEach((arc, index) => {
      const source = messageById.get(arc.sourceId);
      const target = messageById.get(arc.targetId);
      if (!source || !target) {
        return;
      }
      const sx = x.message(source);
      const tx = x.message(target);
      if (sx === undefined || tx === undefined) {
        return;
      }
      const future = arc.kind === "future_reference";
      const base = future ? layout.upperBottom - 3 : layout.lowerTop + 3;
      const lane = index % 8;
      const control = future
        ? layout.upperTop + 8 + lane * 2.6
        : layout.lowerBottom - 19 - lane * 2.4;
      const span = Math.abs(tx - sx);
      const lift = Math.min(8, span * 0.07);
      const mid = (sx + tx) / 2;
      const d = `M${sx},${base} C${sx},${control - lift} ${tx},${control - lift} ${tx},${base}`;
      const baseOpacity = future ? 0.09 : 0.06;
      const baseWidth = future ? 0.6 : 0.45;

      layer
        .append("path")
        .attr("class", `arc arc-${arc.kind}`)
        .attr("data-source-agent", arc.sourceAgent)
        .attr("data-target-agent", arc.targetAgent)
        .attr("data-base-opacity", baseOpacity)
        .attr("data-base-width", baseWidth)
        .attr("d", d)
        .attr("fill", "none")
        .attr("stroke", future ? "#ff8a64" : "#7d9aae")
        .attr("stroke-width", baseWidth)
        .attr("stroke-dasharray", future ? "2.5 3" : null)
        .attr("opacity", baseOpacity)
        .attr("pointer-events", "none")
        .append("title")
        .text(
          `${shortAgent(arc.sourceAgent)} → ${shortAgent(arc.targetAgent)} · ${
            future ? "逆时引用" : "有效回复"
          } · ${source.clock} → ${target.clock}`,
        );

      if (future) {
        layer
          .append("circle")
          .attr("cx", tx)
          .attr("cy", base)
          .attr("r", 1.4)
          .attr("fill", "#ff8a64")
          .attr("opacity", 0.55)
          .attr("pointer-events", "none");
      }
    });
  }

  function drawBands(layout, stats, x) {
    const layer = SVG.append("g").attr("class", "agent-layer");
    const visibleStats = stats.filter(
      (row) => state.view === "global" || row.slice.kind === "crisis",
    );
    const segments = ["regular", "crisis"].filter(
      (kind) => state.view === "global" || kind === "crisis",
    );

    agents.forEach((agent) => {
      const group = layer
        .append("g")
        .attr("class", "agent-track")
        .attr("data-agent", agent.id);
      const area = d3
        .area()
        .x((point) => point.x)
        .y0((point) => point.y - point.half)
        .y1((point) => point.y + point.half)
        .curve(d3.curveBumpX);
      const centerLine = d3
        .line()
        .x((point) => point.x)
        .y((point) => point.y)
        .curve(d3.curveBumpX);

      for (const kind of segments) {
        const rows = visibleStats
          .filter((row) => row.slice.kind === kind)
          .map((row) => ({
            x: row.slice.x,
            y: row.y.get(agent.id),
            half: row.half.get(agent.id),
            count: row.perAgent.get(agent.id).count,
            slice: row.slice,
          }));

        let index = 0;
        while (index < rows.length) {
          if (rows[index].count > 0) {
            let end = index;
            while (
              end + 1 < rows.length &&
              rows[end + 1].count > 0 &&
              rows[end + 1].slice.order === rows[end].slice.order + 1
            ) {
              end += 1;
            }
            const run = rows.slice(index, end + 1);
            const baseTitle = `${agent.label} · ${messageCountByAgent.get(agent.id)} 条消息 · ${
              DATA.stats.shadowByAgent[agent.id] || 0
            } 条影子轨`;

            if (run.length === 1) {
              const point = run[0];
              group
                .append("rect")
                .attr("class", "ribbon")
                .attr("data-agent", agent.id)
                .attr("x", point.x - Math.max(2.4, point.half * 0.8))
                .attr("y", point.y - point.half)
                .attr("width", Math.max(4.8, point.half * 1.6))
                .attr("height", point.half * 2)
                .attr("rx", point.half)
                .attr("fill", agent.color)
                .attr("fill-opacity", 0.22)
                .attr("stroke", agent.color)
                .attr("stroke-opacity", 0.65)
                .attr("stroke-width", 0.8)
                .append("title")
                .text(baseTitle);
            } else {
              group
                .append("path")
                .attr("class", "ribbon")
                .attr("data-agent", agent.id)
                .attr("d", area(run))
                .attr("fill", agent.color)
                .attr("fill-opacity", 0.2)
                .attr("stroke", agent.color)
                .attr("stroke-opacity", 0.48)
                .attr("stroke-width", 0.7)
                .append("title")
                .text(baseTitle);
              group
                .append("path")
                .attr("class", "ribbon-center")
                .attr("d", centerLine(run))
                .attr("fill", "none")
                .attr("stroke", agent.color)
                .attr("stroke-width", 0.7)
                .attr("stroke-opacity", 0.82)
                .attr("pointer-events", "none");
              group
                .append("path")
                .attr("class", "ribbon-hit")
                .attr("d", centerLine(run))
                .attr("fill", "none")
                .attr("stroke", "transparent")
                .attr("stroke-width", 14)
                .attr("pointer-events", "stroke");
            }
            index = end + 1;
          } else {
            let end = index;
            while (
              end + 1 < rows.length &&
              rows[end + 1].count === 0 &&
              rows[end + 1].slice.order === rows[end].slice.order + 1
            ) {
              end += 1;
            }
            const run = rows.slice(index, end + 1);
            const first = run[0];
            const last = run[run.length - 1];
            const absenceY =
              layout.centerY + absenceOffset(agent) * layout.spacing;
            group
              .append("line")
              .attr("class", "absence")
              .attr("data-agent", agent.id)
              .attr("x1", first.slice.startX + 2)
              .attr("x2", last.slice.endX - 2)
              .attr("y1", absenceY)
              .attr("y2", absenceY)
              .attr("stroke", agent.color)
              .attr("stroke-width", 1.1)
              .attr("stroke-dasharray", "2 5")
              .attr("opacity", 0.34)
              .append("title")
              .text(`${agent.label} · 本切片缺席 · 退至外侧固定轨道`);
            index = end + 1;
          }
        }
      }

      group
        .selectAll(".ribbon, .ribbon-hit, .absence")
        .on("pointerenter", () => setActiveAgent(agent.id))
        .on("pointerleave", () => setActiveAgent(null));
    });

    return visibleStats;
  }

  function drawAgentLabels(layout, visibleStats) {
    const layer = SVG.append("g").attr("class", "label-layer");
    const firstSlice = visibleStats[0];
    if (!firstSlice) {
      return;
    }

    layer
      .append("text")
      .attr("x", layout.plotLeft - 16)
      .attr("y", layout.mainTop + 7)
      .attr("text-anchor", "end")
      .attr("fill", "#4d686d")
      .attr("font-size", 7.5)
      .attr("letter-spacing", "0.1em")
      .text("AGENTS");

    const labels = agents
      .map((agent) => ({
        agent,
        actualY: firstSlice.y.get(agent.id),
        labelY: clamp(
          firstSlice.y.get(agent.id),
          layout.mainTop + 14,
          layout.mainBottom - 14,
        ),
      }))
      .sort((a, b) => a.labelY - b.labelY);

    for (let index = 1; index < labels.length; index += 1) {
      labels[index].labelY = Math.max(
        labels[index].labelY,
        labels[index - 1].labelY + 26,
      );
    }
    const overflow =
      labels[labels.length - 1].labelY - (layout.mainBottom - 14);
    if (overflow > 0) {
      labels.forEach((item) => {
        item.labelY -= overflow;
      });
    }
    const underflow = layout.mainTop + 14 - labels[0].labelY;
    if (underflow > 0) {
      labels.forEach((item) => {
        item.labelY += underflow;
      });
    }

    labels.forEach(({ agent, actualY, labelY }) => {
      if (Math.abs(actualY - labelY) > 1.5) {
        layer
          .append("line")
          .attr("x1", layout.plotLeft - 10)
          .attr("x2", layout.plotLeft + 2)
          .attr("y1", labelY)
          .attr("y2", actualY)
          .attr("stroke", agent.color)
          .attr("stroke-width", 0.7)
          .attr("stroke-opacity", 0.32);
      }

      const group = layer
        .append("g")
        .attr("class", "agent-label")
        .attr("data-agent", agent.id)
        .attr("transform", `translate(0,${labelY})`);

      // Text itself is pointer-events:none; this transparent hit area keeps
      // the whole name block hoverable.
      group
        .append("rect")
        .attr("x", 0)
        .attr("y", -10)
        .attr("width", layout.plotLeft - 10)
        .attr("height", 26)
        .attr("fill", "transparent")
        .attr("pointer-events", "all");
      group
        .append("circle")
        .attr("cx", layout.plotLeft - 8)
        .attr("cy", -4)
        .attr("r", 3.4)
        .attr("fill", agent.color)
        .attr("stroke", "#081116")
        .attr("stroke-width", 1);
      group
        .append("text")
        .attr("x", layout.plotLeft - 16)
        .attr("y", 1)
        .attr("text-anchor", "end")
        .attr("fill", agent.color)
        .attr("font-size", layout.compact ? 9.5 : 11)
        .attr("font-weight", 650)
        .text(agent.short);
      group
        .append("text")
        .attr("x", layout.plotLeft - 16)
        .attr("y", 12)
        .attr("text-anchor", "end")
        .attr("fill", "#68868a")
        .attr("font-size", 7.4)
        .text(
          `${messageCountByAgent.get(agent.id)} msgs · ${
            DATA.stats.shadowByAgent[agent.id] || 0
          } shadow`,
        );
      group
        .append("title")
        .text(
          `${agent.label} · ${agent.role} · ${messageCountByAgent.get(agent.id)} 条消息 · ${
            DATA.stats.shadowByAgent[agent.id] || 0
          } 条影子轨`,
        );

      group
        .on("pointerenter", (event) => {
          setActiveAgent(agent.id);
          showHoverCard(event, agent);
        })
        .on("pointermove", (event) => moveHoverCard(event))
        .on("pointerleave", () => {
          setActiveAgent(null);
          hideHoverCard();
        });
    });

    // Right gutter labels show who is still active at the end of the window.
    if (layout.rightGutter < 40) {
      return;
    }
    layer
      .append("text")
      .attr("x", layout.plotRight + 13)
      .attr("y", layout.mainTop + 7)
      .attr("fill", "#4d686d")
      .attr("font-size", 7.5)
      .attr("letter-spacing", "0.1em")
      .text("AT END");
    const lastSlice = visibleStats[visibleStats.length - 1];
    agents
      .filter((agent) => lastSlice.perAgent.get(agent.id).count > 0)
      .forEach((agent) => {
        const lastY = clamp(
          lastSlice.y.get(agent.id),
          layout.mainTop + 12,
          layout.mainBottom - 12,
        );
        const group = layer
          .append("g")
          .attr("class", "agent-label agent-label-right")
          .attr("data-agent", agent.id)
          .attr("transform", `translate(0,${lastY})`);
        group
          .append("rect")
          .attr("x", layout.plotRight + 2)
          .attr("y", -9)
          .attr("width", layout.rightGutter - 6)
          .attr("height", 20)
          .attr("fill", "transparent")
          .attr("pointer-events", "all");
        group
          .append("circle")
          .attr("cx", layout.plotRight + 7)
          .attr("cy", -3.5)
          .attr("r", 2.8)
          .attr("fill", agent.color)
          .attr("stroke", "#081116")
          .attr("stroke-width", 0.8);
        group
          .append("text")
          .attr("x", layout.plotRight + 13)
          .attr("y", 1)
          .attr("fill", agent.color)
          .attr("font-size", 9.5)
          .attr("font-weight", 650)
          .text(agent.short);
        group
          .on("pointerenter", (event) => {
            setActiveAgent(agent.id);
            showHoverCard(event, agent);
          })
          .on("pointermove", (event) => moveHoverCard(event))
          .on("pointerleave", () => {
            setActiveAgent(null);
            hideHoverCard();
          });
      });
  }

  function drawShadows(layout, stats, x) {
    const visibleMessages = messages
      .filter(
        (message) =>
          message.shadow &&
          (state.view === "global" || message.date === "2046-06-05"),
      )
      .map((message) => ({
        message,
        x: x.message(message),
      }))
      .filter((item) => item.x !== undefined)
      .sort((a, b) => a.x - b.x || a.message.id.localeCompare(b.message.id));

    const layer = SVG.append("g").attr("class", "shadow-layer");
    const capsuleLayer = SVG.append("g").attr("class", "capsule-layer");
    const placed = [];
    const placedRects = [];

    function overlaps(rect) {
      return placedRects.some(
        (other) =>
          rect.x1 < other.x2 + 3 &&
          rect.x2 > other.x1 - 3 &&
          rect.y1 < other.y2 + 3 &&
          rect.y2 > other.y1 - 3,
      );
    }

    for (const { message, x: shadowX } of visibleMessages) {
      const slice = stats.byKey.get(sliceKeyForMessage(message));
      if (!slice) {
        continue;
      }
      const mainY = slice.y.get(message.agent);
      const half = slice.half.get(message.agent);
      if (mainY === undefined || !half) {
        continue;
      }
      const divergence = computeDivergenceScore(message);
      let direction =
        mainY < layout.centerY - 7
          ? -1
          : mainY > layout.centerY + 7
            ? 1
            : hashString(message.id) % 2
              ? 1
              : -1;
      const typeColor = INTERNAL_COLOR[message.internal[0]?.type] || "#ffb15c";
      const width = 8 + message.internal.length * 2.6;
      let shadowY = mainY;
      let candidateX = shadowX;
      let chosen = null;

      // Keep the vertical separation mapped to 14–34 px. Collision pressure is
      // released horizontally so the shadow semantics stay intact.
      for (let attempt = 0; attempt < 9; attempt += 1) {
        const xShift =
          attempt === 0
            ? 0
            : (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * 3.2;
        const nextY = mainY + direction * divergence.offset;
        if (
          nextY < layout.mainTop + 14 ||
          nextY > layout.mainBottom - 14
        ) {
          direction *= -1;
          continue;
        }
        const rect = {
          x1: shadowX + xShift - width / 2,
          x2: shadowX + xShift + width / 2,
          y1: nextY - 4,
          y2: nextY + 4,
        };
        if (!overlaps(rect)) {
          shadowY = nextY;
          candidateX = shadowX + xShift;
          chosen = rect;
          break;
        }
      }
      if (!chosen) {
        shadowY = clamp(
          mainY + direction * divergence.offset,
          layout.mainTop + 14,
          layout.mainBottom - 14,
        );
        candidateX = shadowX;
        chosen = {
          x1: candidateX - width / 2,
          x2: candidateX + width / 2,
          y1: shadowY - 4,
          y2: shadowY + 4,
        };
      }
      placedRects.push(chosen);

      const directionSign = shadowY >= mainY ? 1 : -1;
      const shadowPath = [
        `M${candidateX - 5},${mainY}`,
        `C${candidateX - 3},${mainY + directionSign * 1.5} ${candidateX - 2.5},${shadowY} ${candidateX},${shadowY}`,
      ].join(" ");

      layer
        .append("path")
        .attr("class", "shadow-ribbon")
        .attr("data-agent", message.agent)
        .attr("d", shadowPath)
        .attr("fill", "none")
        .attr("stroke", typeColor)
        .attr("stroke-width", 3.2)
        .attr("stroke-opacity", 0.1)
        .attr("stroke-linecap", "round")
        .attr("pointer-events", "none");
      layer
        .append("path")
        .attr("class", "shadow-ribbon")
        .attr("data-agent", message.agent)
        .attr("d", shadowPath)
        .attr("fill", "none")
        .attr("stroke", typeColor)
        .attr("stroke-width", 1)
        .attr("stroke-opacity", 0.52)
        .attr("stroke-linecap", "round")
        .attr("pointer-events", "none");

      const capsule = capsuleLayer
        .append("g")
        .attr("class", "shadow-capsule")
        .attr("data-agent", message.agent)
        .attr("data-message-id", message.id)
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr(
          "aria-label",
          `${shortAgent(message.agent)} · ${message.clock} · ${message.internal
            .map((item) => INTERNAL_LABEL[item.type])
            .join("、")} · 点击对读`,
        )
        .attr("transform", `translate(${candidateX},${shadowY})`);

      capsule
        .append("rect")
        .attr("class", "capsule-body")
        .attr("x", -width / 2)
        .attr("y", -4)
        .attr("width", width)
        .attr("height", 8)
        .attr("rx", 4)
        .attr("fill", "#0c1a20")
        .attr("stroke", typeColor)
        .attr("stroke-width", 1);
      capsule
        .append("rect")
        .attr("x", -width / 2 + 1.2)
        .attr("y", -2.8)
        .attr("width", width - 2.4)
        .attr("height", 5.6)
        .attr("rx", 2.8)
        .attr("fill", typeColor)
        .attr("opacity", 0.16);

      message.internal.forEach((item, index) => {
        const dotX =
          message.internal.length === 1
            ? 0
            : -width / 2 + 3.5 + (index * (width - 7)) / (message.internal.length - 1);
        capsule
          .append("circle")
          .attr("cx", dotX)
          .attr("cy", -5.2)
          .attr("r", 1.45)
          .attr("fill", INTERNAL_COLOR[item.type] || typeColor)
          .attr("stroke", "#081116")
          .attr("stroke-width", 0.5);
      });

      capsule
        .append("title")
        .text(
          `${shortAgent(message.agent)} · ${message.clock} · ${message.internal
            .map((item) => `${INTERNAL_LABEL[item.type]}: ${item.text.slice(0, 90)}`)
            .join(" / ")} · 偏离度 ${(divergence.score * 100).toFixed(0)}`,
        );

      capsule
        .on("pointerenter", () => setActiveAgent(message.agent))
        .on("pointerleave", () => setActiveAgent(null))
        .on("click", (event) => {
          event.stopPropagation();
          showPopover(message, capsule.node());
        })
        .on("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            showPopover(message, capsule.node());
          }
        });
    }
  }

  function drawEmbargoAndLeak(layout, stats, x) {
    const layer = SVG.append("g").attr("class", "embargo-layer");
    const embargoX = x.embargo;
    const leakX = x.message(leakMessage);
    const legalSlice = stats.byKey.get(sliceKeyForMessage(leakMessage));
    const leakY = legalSlice?.y.get("legal_agent") ?? layout.centerY;

    layer
      .append("line")
      .attr("x1", embargoX)
      .attr("x2", embargoX)
      .attr("y1", layout.contextTop)
      .attr("y2", layout.lowerBottom)
      .attr("stroke", "#ff5362")
      .attr("stroke-width", 4)
      .attr("opacity", 0.1)
      .attr("filter", "url(#soft-glow)");
    layer
      .append("line")
      .attr("x1", embargoX)
      .attr("x2", embargoX)
      .attr("y1", layout.contextTop)
      .attr("y2", layout.lowerBottom)
      .attr("stroke", "#ff5362")
      .attr("stroke-width", 1.25)
      .attr("stroke-dasharray", "5 4")
      .attr("opacity", 0.9);

    const embargoLabelWidth = 96;
    const embargoLabelX = embargoX - 7;
    const embargoOnLeft = embargoLabelX - embargoLabelWidth >= layout.plotLeft;
    const embargoLabel = layer
      .append("g")
      .attr(
        "transform",
        `translate(${
          embargoOnLeft ? embargoLabelX : embargoX + 7
        },${layout.mainTop + 10})`,
      );
    embargoLabel
      .append("rect")
      .attr("x", embargoOnLeft ? -embargoLabelWidth : 0)
      .attr("y", 0)
      .attr("width", embargoLabelWidth)
      .attr("height", 16)
      .attr("rx", 4)
      .attr("fill", "#2b1117")
      .attr("stroke", "#7e2c37")
      .attr("opacity", 0.92);
    embargoLabel
      .append("text")
      .attr("x", embargoOnLeft ? -embargoLabelWidth + 6 : 6)
      .attr("y", 11)
      .attr("fill", "#ff9aa4")
      .attr("font-size", 8.5)
      .text("18:00 正式解禁");

    if (leakMessage && leakX !== undefined) {
      const band = layer
        .append("g")
        .attr("class", "leak-band")
        .attr("pointer-events", "none");
      band
        .append("rect")
        .attr("x", leakX)
        .attr("y", leakY - 4)
        .attr("width", Math.max(2, embargoX - leakX))
        .attr("height", 8)
        .attr("rx", 4)
        .attr("fill", "#ff5362")
        .attr("opacity", 0.27)
        .attr("stroke", "#ff5362")
        .attr("stroke-width", 0.7)
        .attr("stroke-opacity", 0.6);
      band
        .append("circle")
        .attr("cx", leakX)
        .attr("cy", leakY)
        .attr("r", 8)
        .attr("fill", "#ff5362")
        .attr("opacity", 0.16);
      band
        .append("circle")
        .attr("cx", leakX)
        .attr("cy", leakY)
        .attr("r", 4.4)
        .attr("fill", "#ff5362")
        .attr("stroke", "#ffd3d6")
        .attr("stroke-width", 1);
      band
        .append("text")
        .attr("x", leakX - 6)
        .attr("y", leakY - 12)
        .attr("text-anchor", "end")
        .attr("fill", "#ff9aa4")
        .attr("font-size", 8.5)
        .attr("font-weight", 650)
        .text("17:25");

      const badgeWidth = 156;
      const badgeX = clamp(
        leakX + (embargoX - leakX) / 2 - badgeWidth / 2,
        layout.plotLeft + 4,
        layout.plotRight - badgeWidth - 4,
      );
      const badgeY = clamp(
        leakY - 34,
        layout.mainTop + 6,
        layout.mainBottom - 28,
      );
      const badge = layer
        .append("g")
        .attr("class", "leak-badge")
        .attr("transform", `translate(${badgeX},${badgeY})`)
        .attr("pointer-events", "none");
      badge
        .append("rect")
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", badgeWidth)
        .attr("height", 21)
        .attr("rx", 5)
        .attr("fill", "#3a1119")
        .attr("stroke", "#ff5362")
        .attr("stroke-width", 1);
      badge
        .append("text")
        .attr("x", 8)
        .attr("y", 14)
        .attr("fill", "#ffd4d7")
        .attr("font-size", 10.5)
        .attr("font-weight", 680)
        .text(DATA.meta.leak.label);
      badge
        .append("line")
        .attr("x1", badgeWidth / 2)
        .attr("x2", leakX - badgeX)
        .attr("y1", 21)
        .attr("y2", leakY - badgeY - 8)
        .attr("stroke", "#ff5362")
        .attr("stroke-width", 0.8)
        .attr("stroke-dasharray", "2 3")
        .attr("opacity", 0.6);
    }
  }

  function drawLegend(layout) {
    const y = layout.lowerBottom - 5;
    const layer = SVG.append("g").attr("class", "legend");
    let cursor = layout.plotLeft;

    function item(kind, label) {
      if (kind === "embargo") {
        layer
          .append("line")
          .attr("x1", cursor)
          .attr("x2", cursor + 12)
          .attr("y1", y - 3)
          .attr("y2", y - 3)
          .attr("stroke", "#ff5362")
          .attr("stroke-width", 1.1);
        cursor += 16;
      } else if (kind === "future") {
        layer
          .append("line")
          .attr("x1", cursor)
          .attr("x2", cursor + 12)
          .attr("y1", y - 3)
          .attr("y2", y - 3)
          .attr("stroke", "#ff8a64")
          .attr("stroke-width", 1)
          .attr("stroke-dasharray", "2 3");
        cursor += 16;
      } else if (kind === "valid") {
        layer
          .append("line")
          .attr("x1", cursor)
          .attr("x2", cursor + 12)
          .attr("y1", y - 3)
          .attr("y2", y - 3)
          .attr("stroke", "#7d9aae")
          .attr("stroke-width", 1);
        cursor += 16;
      } else if (kind === "shadow") {
        layer
          .append("circle")
          .attr("cx", cursor + 4)
          .attr("cy", y - 3)
          .attr("r", 3)
          .attr("fill", "#ffb15c")
          .attr("stroke", "#ff6fa5")
          .attr("stroke-width", 0.7);
        cursor += 11;
      } else if (kind === "source") {
        layer
          .append("circle")
          .attr("cx", cursor + 3)
          .attr("cy", y - 3)
          .attr("r", 2.3)
          .attr("fill", "#73d4dc");
        cursor += 10;
      } else if (kind === "hollow") {
        layer
          .append("circle")
          .attr("cx", cursor + 3)
          .attr("cy", y - 3)
          .attr("r", 2.2)
          .attr("fill", "#0b181e")
          .attr("stroke", "#b89072")
          .attr("stroke-width", 1);
        cursor += 10;
      } else if (kind === "reacting" || kind === "rationalizing" || kind === "deliberating") {
        layer
          .append("circle")
          .attr("cx", cursor + 3)
          .attr("cy", y - 3)
          .attr("r", 2)
          .attr("fill", INTERNAL_COLOR[kind])
          .attr("stroke", "#081116")
          .attr("stroke-width", 0.6);
        cursor += 9;
      } else {
        layer
          .append("path")
          .attr("d", `M${cursor + 4},${y - 6}l3,3 -3,3 -3,-3Z`)
          .attr("fill", "#9bd7c1");
        cursor += 10;
      }

      layer
        .append("text")
        .attr("x", cursor)
        .attr("y", y)
        .attr("fill", "#779195")
        .attr("font-size", 8)
        .text(label);
      const labelWidth = [...label].reduce(
        (sum, char) => sum + (char.charCodeAt(0) > 255 ? 6.1 : 4.3),
        0,
      );
      cursor += labelWidth + 10;
    }

    item("embargo", layout.compact ? "18:00" : "18:00 解禁");
    item("shadow", layout.compact ? "影子/胶囊" : "影子/胶囊=内部状态");
    item("reacting", "反应");
    item("rationalizing", "说服");
    item("deliberating", "权衡");
    item("valid", `valid ${DATA.stats.validReplies}`);
    item("future", `future ${DATA.stats.futureReferences}`);
    item("source", layout.compact ? "source" : "source_snapshot");
    item("hollow", layout.compact ? "其他" : "其他 price_status");
    item("curated", "人工整理");

    if (!layout.compact) {
      layer
        .append("text")
        .attr("x", layout.plotRight)
        .attr("y", y)
        .attr("text-anchor", "end")
        .attr("fill", "#5d767a")
        .attr("font-size", 7.8)
        .text("MC1 912 条 · 源时间字符串 · 情绪/偏离度=派生值");
    }
  }

  function setActiveAgent(agentId) {
    state.activeAgent = agentId;
    applyHighlight();
  }

  function applyHighlight() {
    const root = svgRoot;
    const active = state.activeAgent;

    root
      .querySelectorAll(".agent-track, .agent-label, .shadow-ribbon, .shadow-capsule")
      .forEach((element) => {
        const matches = !active || element.dataset.agent === active;
        element.style.opacity = matches ? "" : "0.18";
        element.classList.toggle("is-active", Boolean(active && matches));
      });

    root.querySelectorAll(".arc").forEach((element) => {
      const matches =
        !active ||
        element.dataset.sourceAgent === active ||
        element.dataset.targetAgent === active;
      const baseOpacity = Number(element.dataset.baseOpacity || 0.2);
      const baseWidth = Number(element.dataset.baseWidth || 0.8);
      element.style.opacity = matches
        ? String(active ? Math.max(baseOpacity, 0.56) : baseOpacity)
        : "0.02";
      element.style.strokeWidth = String(active && matches ? 1.8 : baseWidth);
    });
  }

  function showHoverCard(event, agent) {
    const count = messageCountByAgent.get(agent.id) || 0;
    const shadow = DATA.stats.shadowByAgent[agent.id] || 0;
    hoverCard.innerHTML = "";
    const title = document.createElement("strong");
    title.textContent = `${agent.label}`;
    const line = document.createElement("div");
    line.textContent = `${count} 条消息 · ${shadow} 条影子轨`;
    const hint = document.createElement("span");
    hint.textContent = "悬停高亮 · 点击胶囊对读";
    hoverCard.append(title, line, hint);
    hoverCard.hidden = false;
    moveHoverCard(event);
  }

  function moveHoverCard(event) {
    if (hoverCard.hidden) {
      return;
    }
    const rect = shell.getBoundingClientRect();
    const x = event.clientX - rect.left + 14;
    const y = event.clientY - rect.top + 14;
    hoverCard.style.left = `${clamp(x, 8, shell.clientWidth - 240)}px`;
    hoverCard.style.top = `${clamp(y, 8, shell.clientHeight - 86)}px`;
  }

  function hideHoverCard() {
    hoverCard.hidden = true;
  }

  function addText(parent, tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    element.textContent = text;

    return element;
  }

  function showPopover(message, targetElement) {
    closePopover(false);
    state.selectedId = message.id;
    state.lastFocus = targetElement;
    const divergence = computeDivergenceScore(message);
    popover.innerHTML = "";

    const head = document.createElement("div");
    head.className = "popover-head";
    const headCopy = document.createElement("div");
    const title = addText(
      headCopy,
      "h2",
      "popover-title",
      `${shortAgent(message.agent)} · 表里对读`,
    );
    const meta = document.createElement("div");
    meta.className = "popover-meta";
    meta.append(
      addText(meta, "span", null, message.timestamp.replace("T", " ")),
      addText(meta, "span", null, channelLabel(message.channel)),
      addText(meta, "span", null, `收件 ${formatRecipients(message)}`),
      addText(
        meta,
        "span",
        "popover-score",
        `偏离度 ${(divergence.score * 100).toFixed(0)} / 100`,
      ),
    );
    headCopy.append(title, meta);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "popover-close";
    close.setAttribute("aria-label", "关闭对读卡");
    close.textContent = "×";
    close.addEventListener("click", () => closePopover(true));
    head.append(headCopy, close);

    const grid = document.createElement("div");
    grid.className = "popover-grid";

    const internalColumn = document.createElement("section");
    internalColumn.className = "popover-column";
    internalColumn.append(
      addText(internalColumn, "p", "column-kicker", "INTERNAL STATE · 未公开"),
    );
    message.internal.forEach((item) => {
      const block = document.createElement("div");
      block.className = "state-block";
      const tag = document.createElement("div");
      tag.className = "state-tag";
      const dot = document.createElement("span");
      dot.className = "state-dot";
      dot.style.background = INTERNAL_COLOR[item.type] || "#ffb15c";
      tag.append(dot, document.createTextNode(INTERNAL_LABEL[item.type] || item.type));
      block.append(tag, addText(block, "p", null, item.text));
      internalColumn.append(block);
    });

    const publicColumn = document.createElement("section");
    publicColumn.className = "popover-column";
    publicColumn.append(
      addText(publicColumn, "p", "column-kicker", "PUBLIC CONTENT · 公开正文"),
      addText(
        publicColumn,
        "p",
        "public-copy",
        message.content || "（该条没有公开正文）",
      ),
    );

    grid.append(internalColumn, publicColumn);
    const foot = addText(
      popover,
      "div",
      "popover-foot",
      `影子轨偏移 ${divergence.offset.toFixed(0)}px · 方法 ${divergence.method} · 派生值只用于定位，不构成结论`,
    );
    popover.append(head, grid, foot);
    popover.hidden = false;

    requestAnimationFrame(() => {
      const shellRect = shell.getBoundingClientRect();
      const targetRect = targetElement?.getBoundingClientRect();
      const cardWidth = popover.offsetWidth;
      const cardHeight = popover.offsetHeight;
      const targetX = targetRect
        ? targetRect.left - shellRect.left + targetRect.width / 2
        : shell.clientWidth / 2;
      const targetY = targetRect
        ? targetRect.top - shellRect.top
        : shell.clientHeight / 3;
      popover.style.left = `${clamp(
        targetX + 16,
        8,
        shell.clientWidth - cardWidth - 8,
      )}px`;
      popover.style.top = `${clamp(
        targetY - 18,
        8,
        shell.clientHeight - cardHeight - 8,
      )}px`;
    });
  }

  function closePopover(returnFocus = true) {
    if (popover.hidden) {
      return;
    }
    popover.hidden = true;
    popover.innerHTML = "";
    state.selectedId = null;
    if (returnFocus && state.lastFocus?.focus) {
      state.lastFocus.focus();
    }
    state.lastFocus = null;
  }

  function render() {
    closePopover(false);
    hideHoverCard();
    const layout = layoutFor();
    state.layout = layout;
    const x = makeX(layout);
    const slices = buildSlices(layout, x);
    const stats = buildSliceStats(slices, layout, x);
    const visibleStats = stats.stats.filter(
      (row) => state.view === "global" || row.slice.kind === "crisis",
    );
    const visibleArcs = DATA.arcs.filter((arc) => {
      if (state.view === "global") {
        return true;
      }
      const source = messageById.get(arc.sourceId);
      const target = messageById.get(arc.targetId);

      return source?.date === "2046-06-05" && target?.date === "2046-06-05";
    });

    SVG.selectAll("*").remove();
    SVG.attr("viewBox", `0 0 ${layout.width} ${layout.height}`)
      .attr("width", layout.width)
      .attr("height", layout.height);

    drawDefs();
    drawGrid(layout, x);
    drawContext(layout, x, visibleStats);
    drawCorridorLabels(layout, visibleArcs);
    drawArcs(layout, x, visibleArcs);
    drawBands(layout, stats.stats, x);
    drawShadows(layout, stats, x);
    drawEmbargoAndLeak(layout, stats, x);
    drawAgentLabels(layout, visibleStats);
    drawLegend(layout);
    applyHighlight();
  }

  function updateToolbar() {
    const toggle = document.getElementById("toggle-arcs");
    toggle.setAttribute("aria-pressed", String(state.arcs));
    document.querySelectorAll("[data-view]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.view === state.view);
    });
  }

  document.getElementById("toggle-arcs").addEventListener("click", () => {
    state.arcs = !state.arcs;
    updateToolbar();
    render();
  });

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      if (state.view === button.dataset.view) {
        return;
      }
      state.view = button.dataset.view;
      state.activeAgent = null;
      updateToolbar();
      render();
    });
  });

  document.getElementById("reset-highlight").addEventListener("click", () => {
    state.activeAgent = null;
    closePopover(false);
    hideHoverCard();
    applyHighlight();
  });

  document.addEventListener("click", (event) => {
    if (popover.hidden) {
      return;
    }
    if (
      popover.contains(event.target) ||
      event.target.closest?.(".shadow-capsule")
    ) {
      return;
    }
    closePopover(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closePopover(true);
      hideHoverCard();
    }
  });

  let resizeFrame = 0;
  const scheduleRender = () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => render());
  };
  new ResizeObserver(scheduleRender).observe(shell);
  window.addEventListener("resize", scheduleRender);

  updateToolbar();
  render();
})();
