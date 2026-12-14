"use strict";

// Static language examples: switching tabs never contacts an Agent or service.
const skillExamples = {
  create: {
    request: "“每个工作日早上九点，检查这三个网页。只有正文变化时才生成摘要，保存到工作区，再通知我。”",
    response: "我会先确认网址和时区，复用可用的收藏节点，再编排定时、对比、摘要和通知步骤。先校验并试运行，确认后启用。",
    capabilities: ["设置触发", "编排节点", "按需调用 Agent"]
  },
  adjust: {
    request: "“把简报改到晚上十一点，只处理有更新的项目。先暂停自动执行，再把摘要节点收藏起来。”",
    response: "我会读取现有流程，调整时间与筛选条件，校验后保存，并暂停自动触发。摘要节点会另存为收藏，之后可以在其他流程复用。",
    capabilities: ["修改流程", "暂停自动触发", "收藏并复用"]
  },
  inspect: {
    request: "“昨晚的代码检查为什么失败？帮我看看哪个步骤出了问题，先给出修改建议。”",
    response: "我会查看那次运行的节点时间线、输出与日志，定位失败步骤，区分命令、环境和模型调用问题，再给出调整建议。",
    capabilities: ["查询运行记录", "读取节点日志", "辅助排查"]
  }
};
const skillTabs = [...document.querySelectorAll("[data-skill-example]")];
function selectSkillExample(tab, focus = false) {
  const example = skillExamples[tab.dataset.skillExample];
  skillTabs.forEach(item => {
    const selected = item === tab;
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
  document.getElementById("skill-dialogue").setAttribute("aria-labelledby", tab.id);
  document.getElementById("skill-request").textContent = example.request;
  document.getElementById("skill-response").textContent = example.response;
  document.getElementById("skill-understanding").replaceChildren(...example.capabilities.map(label => {
    const chip = document.createElement("span");
    chip.textContent = label;
    return chip;
  }));
  if (focus) tab.focus();
}
skillTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectSkillExample(tab));
  tab.addEventListener("keydown", event => {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % skillTabs.length;
    if (event.key === "ArrowLeft") next = (index + skillTabs.length - 1) % skillTabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = skillTabs.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      selectSkillExample(skillTabs[next], true);
    }
  });
});

// These scenarios explain capabilities only. They never call the local daemon.
const scenarios = {
  briefing: {
    title: "每日工作简报", category: "日常效率", trigger: "每个工作日 · 09:00", triggerIcon: "clock",
    note: "只在生成摘要时调用 AI，其余步骤由 Flow 执行。",
    nodes: [
      ["clock", "TRIGGER", "定时触发", "工作日 09:00"],
      ["folder", "ACTION", "收集工作内容", "读取指定工作区"],
      ["spark", "AGENT", "生成今日摘要", "调用本地 Agent"],
      ["bell", "ACTION", "发送桌面通知", "准备好，就告诉你"]
    ]
  },
  files: {
    title: "下载文件整理", category: "文件自动化", trigger: "文件到达 · 自动触发", triggerIcon: "folder",
    note: "监听、分类、归档与通知，全程无需调用 AI。",
    nodes: [
      ["folder", "TRIGGER", "监听文件到达", "指定文件夹 · 去抖"],
      ["code", "CONDITION", "按文件类型分类", "条件分支处理"],
      ["file", "ACTION", "整理到工作区", "执行文件操作"],
      ["bell", "ACTION", "发送完成通知", "整理完成，即时知晓"]
    ]
  },
  code: {
    title: "代码检查助手", category: "开发工作流", trigger: "Webhook · 接收请求", triggerIcon: "code",
    note: "工具检查交给 Flow，检查结果交给 Agent 解读。",
    nodes: [
      ["code", "TRIGGER", "接收检查请求", "Webhook 触发"],
      ["terminal", "CODE", "运行检查脚本", "调用白名单工具"],
      ["spark", "AGENT", "分析检查结果", "让 Agent 提供建议"],
      ["bell", "ACTION", "通知检查结果", "把结果带回桌面"]
    ]
  }
};

const scenarioButtons = [...document.querySelectorAll(".scenario-button")];
const nodeElements = [...document.querySelectorAll(".flow-node")];
const runButton = document.getElementById("demo-run");
const executionStatus = document.getElementById("execution-status");
let currentScenario = "briefing";
let runGeneration = 0;
let running = false;

function setStatus(message) {
  executionStatus.replaceChildren();
  const dot = document.createElement("span");
  dot.className = "status-dot";
  executionStatus.append(dot, document.createTextNode(message));
}

function resetDemo() {
  runGeneration += 1;
  running = false;
  runButton.disabled = false;
  runButton.querySelector("span").textContent = "播放演示";
  nodeElements.forEach(node => {
    node.classList.remove("running", "complete");
    node.querySelector(".node-state").setAttribute("aria-label", "等待播放");
  });
  setStatus("流程已就绪");
}

function selectScenario(key) {
  resetDemo();
  currentScenario = key;
  const scenario = scenarios[key];
  scenarioButtons.forEach(button => {
    const selected = button.dataset.scenario === key;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.getElementById("flow-title").textContent = scenario.title;
  document.getElementById("flow-category").textContent = scenario.category;
  document.getElementById("trigger-text").textContent = scenario.trigger;
  document.getElementById("trigger-icon").setAttribute("href", `#i-${scenario.triggerIcon}`);
  document.getElementById("canvas-note").textContent = scenario.note;
  nodeElements.forEach((node, index) => {
    const [icon, type, title, detail] = scenario.nodes[index];
    node.querySelector("use").setAttribute("href", `#i-${icon}`);
    node.querySelector(".node-type").textContent = type;
    node.querySelector("strong").textContent = title;
    node.querySelector(".node-detail").textContent = detail;
    node.classList.toggle("agent-node", type === "AGENT");
  });
}

scenarioButtons.forEach(button => button.addEventListener("click", () => selectScenario(button.dataset.scenario)));

runButton.addEventListener("click", async () => {
  if (running) return;
  resetDemo();
  running = true;
  const generation = runGeneration;
  runButton.disabled = true;
  runButton.querySelector("span").textContent = "演示中…";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (let index = 0; index < nodeElements.length; index += 1) {
    if (generation !== runGeneration) return;
    const node = nodeElements[index];
    node.classList.add("running");
    node.querySelector(".node-state").setAttribute("aria-label", "演示进行中");
    setStatus(`演示 ${index + 1}/4 · ${scenarios[currentScenario].nodes[index][2]}`);
    await new Promise(resolve => setTimeout(resolve, reducedMotion ? 160 : 800));
    if (generation !== runGeneration) return;
    node.classList.remove("running");
    node.classList.add("complete");
    node.querySelector(".node-state").setAttribute("aria-label", "演示已完成");
  }
  running = false;
  runButton.disabled = false;
  runButton.querySelector("span").textContent = "重新播放";
  setStatus("演示完成 · 4 个节点已展示");
});

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.getElementById("nav-links");
function closeMenu() {
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "打开导航");
  navigation.classList.remove("open");
}
menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
  navigation.classList.toggle("open", open);
});
navigation.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
document.addEventListener("click", event => {
  if (!navigation.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuButton.focus();
  }
});
window.matchMedia("(min-width: 621px)").addEventListener("change", closeMenu);

const installTabs = [...document.querySelectorAll("[data-install]")];
function selectInstallTab(tab, focus = false) {
  installTabs.forEach(item => {
    const selected = item === tab;
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute("aria-controls")).hidden = !selected;
  });
  if (focus) tab.focus();
}
installTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectInstallTab(tab));
  tab.addEventListener("keydown", event => {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % installTabs.length;
    if (event.key === "ArrowLeft") next = (index + installTabs.length - 1) % installTabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = installTabs.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      selectInstallTab(installTabs[next], true);
    }
  });
});
document.getElementById("agent-select").addEventListener("change", event => {
  document.getElementById("skill-command").textContent = `npx skills add KoLoRang/timing-bomb --skill timingbomb --agent ${event.target.value} -g -y`;
});
document.querySelectorAll("[data-start-skill]").forEach(link => {
  link.addEventListener("click", () => selectInstallTab(document.getElementById("tab-skill")));
});

let toastTimer;
function showToast(message) {
  const toast = document.getElementById("toast");
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

async function copyText(value) {
  try {
    if (!navigator.clipboard || !window.isSecureContext) throw new Error("Use local fallback");
    await navigator.clipboard.writeText(value);
  } catch {
    // Keep copy usable when the HTML is opened directly via file://.
    const previousFocus = document.activeElement;
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.cssText = "position:fixed;top:0;left:-9999px;opacity:0";
    document.body.append(textarea);
    textarea.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } finally {
      textarea.remove();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    }
    if (!copied) throw new Error("Clipboard unavailable");
  }
}

document.querySelectorAll("[data-copy]").forEach(button => {
  button.addEventListener("click", async () => {
    try {
      await copyText(document.getElementById(button.dataset.copy).textContent.trim());
      showToast(button.dataset.copyLabel || "命令已复制");
    } catch {
      const source = document.getElementById(button.dataset.copy);
      if (source.hidden) {
        source.hidden = false;
        source.tabIndex = 0;
        source.focus({ preventScroll: true });
        showToast("编排思路已展开，请选中文字手动复制");
      } else {
        showToast(button.dataset.copyLabel ? "请选中编排思路手动复制" : "暂时无法访问剪贴板，请选中命令手动复制");
      }
    }
  });
});

// Inspiration filters only change which static tips are shown.
const ideaFilters = [...document.querySelectorAll("[data-idea-filter]")];
const ideaCards = [...document.querySelectorAll("[data-idea-category]")];
ideaFilters.forEach(button => {
  button.addEventListener("click", () => {
    const category = button.dataset.ideaFilter;
    let visibleCount = 0;
    ideaFilters.forEach(filter => filter.setAttribute("aria-pressed", String(filter === button)));
    ideaCards.forEach(card => {
      const visible = category === "all" || card.dataset.ideaCategory === category;
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    document.getElementById("ideas-count").textContent = `${visibleCount} 个灵感，等你试试`;
  });
});
