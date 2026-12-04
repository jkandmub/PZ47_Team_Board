const form = document.querySelector("#task-form");
const list = document.querySelector("#task-list");
const status = document.querySelector("#status");
const summary = document.querySelector("#summary");
const filter = document.querySelector("#filter");
const search = document.querySelector("#search");
const submitButton = document.querySelector("#submit-button");

let tasks = [];

function setStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}


async function apiRequest(path, options = {}) {
  const response = await fetch(path, options);

  if (!response.ok) {
   
    let message = `Ошибка запроса: ${response.status}`;
    try {
      const data = await response.json();
      if (data && data.error) {
        message = data.error;
      }
    } catch (e) {
      
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}


function renderTasks() {
  list.innerHTML = "";

  const query = search.value.trim().toLowerCase();

  const visibleTasks = tasks.filter((task) => {
    const matchesFilter =
      filter.value === "all" ||
      (filter.value === "active" && !task.done) ||
      (filter.value === "done" && task.done);
    const matchesSearch = task.title.toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });

  if (visibleTasks.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = tasks.length === 0
      ? "Задач пока нет — создайте первую."
      : "Ничего не найдено по текущим условиям отбора.";
    list.appendChild(empty);
  }

  for (const task of visibleTasks) {
    const card = document.createElement("article");
    card.className = task.done ? "task done" : "task";

    const title = document.createElement("h3");
    title.textContent = task.title;

    const meta = document.createElement("p");
    meta.textContent = `${task.category} · приоритет: ${task.priority}`;

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.dataset.action = "toggle";
    toggleButton.dataset.id = task.id;
    toggleButton.textContent = task.done ? "Вернуть в работу" : "Выполнено";

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = task.id;
    deleteButton.className = "secondary";
    deleteButton.textContent = "Удалить";

    actions.append(toggleButton, deleteButton);
    card.append(title, meta, actions);
    list.appendChild(card);
  }

  const total = tasks.length;
  const done = tasks.filter((task) => task.done).length;
  const active = total - done;

  summary.textContent = `Всего: ${total} · Активных: ${active} · Выполненных: ${done}`;
}


async function loadTasks() {
  setStatus("Загружаем задачи…");
  try {
    const data = await apiRequest("/api/tasks");

    tasks = Array.isArray(data && data.items) ? data.items : [];
    renderTasks();
    setStatus(tasks.length
      ? "Список задач загружен."
      : "Список пуст — задач ещё нет.");
  } catch (error) {
    setStatus(`Не удалось загрузить задачи: ${error.message}`, "error");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    title: form.title.value.trim(),
    category: form.category.value,
    priority: form.priority.value,
  };

  if (payload.title.length < 4) {
    setStatus("Название должно быть не короче 4 символов.", "error");
    return;
  }

  submitButton.disabled = true;
  setStatus("Сохраняем задачу…");
  try {
    await apiRequest("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    form.reset();
    form.priority.value = "Средний";
    await loadTasks();
    setStatus("Задача создана.", "success");
  } catch (error) {
    setStatus(`Не удалось создать задачу: ${error.message}`, "error");
  } finally {
    submitButton.disabled = false;
  }
});

list.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;
  const task = tasks.find((item) => String(item.id) === id);
  if (!task) return;

  button.disabled = true;
  try {
    if (action === "toggle") {
      await apiRequest(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !task.done }),
      });
    } else if (action === "delete") {
      await apiRequest(`/api/tasks/${id}`, { method: "DELETE" });
    }
    await loadTasks();
  } catch (error) {
    setStatus(`Не удалось ${action === "toggle" ? "обновить" : "удалить"} задачу: ${error.message}`, "error");
  } finally {
    button.disabled = false;
  }
});

filter.addEventListener("change", renderTasks);
search.addEventListener("input", renderTasks);
document.querySelector("#refresh-button").addEventListener("click", loadTasks);


loadTasks();

