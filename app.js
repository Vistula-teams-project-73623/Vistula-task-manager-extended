let supabaseConfig = null;
let categories = [];

const categoryForm = document.getElementById("category-form");
const categoryNameInput = document.getElementById("category-name");
const categoryListEl = document.getElementById("category-list");

const taskForm = document.getElementById("task-form");
const taskFormTitle = document.getElementById("task-form-title");
const editingTaskIdInput = document.getElementById("editing-task-id");
const taskTitleInput = document.getElementById("task-title");
const taskDescriptionInput = document.getElementById("task-description");
const taskCategorySelect = document.getElementById("task-category");
const taskCompletedInput = document.getElementById("task-completed");
const taskSubmitBtn = document.getElementById("task-submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

const filterCategorySelect = document.getElementById("filter-category");
const filterStatusSelect = document.getElementById("filter-status");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const statusMessageEl = document.getElementById("status-message");
const taskListEl = document.getElementById("task-list");

async function loadConfig() {
  const response = await fetch("config.json");
  if (!response.ok) {
    throw new Error("Failed to load config.json");
  }
  supabaseConfig = await response.json();
}

function getHeaders(includePrefer = false) {
  const headers = {
    apikey: supabaseConfig.supabaseAnonKey,
    Authorization: `Bearer ${supabaseConfig.supabaseAnonKey}`,
    "Content-Type": "application/json",
  };
  if (includePrefer) {
    headers["Prefer"] = "return=representation";
  }
  return headers;
}

function restUrl(path) {
  const baseUrl = supabaseConfig.supabaseUrl.replace(/\/+$/, "");
  return `${baseUrl}/rest/v1${path}`;
}

async function fetchCategories() {
  const response = await fetch(restUrl("/categories?select=*&order=name.asc"), {
    headers: getHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to fetch categories");
  }
  categories = await response.json();
  renderCategories();
  populateCategoryDropdowns();
}

function renderCategories() {
  categoryListEl.innerHTML = "";
  if (categories.length === 0) {
    categoryListEl.innerHTML = "<span class='task-desc'>No categories yet.</span>";
    return;
  }
  categories.forEach((cat) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = `${cat.name} (ID: ${cat.id})`;
    categoryListEl.appendChild(chip);
  });
}

function populateCategoryDropdowns() {
  const previousTaskCat = taskCategorySelect.value;
  const previousFilterCat = filterCategorySelect.value;

  taskCategorySelect.innerHTML = `<option value="">No category</option>`;
  filterCategorySelect.innerHTML = `
    <option value="all">All Categories</option>
    <option value="none">Uncategorized</option>
  `;

  categories.forEach((cat) => {
    const taskOption = document.createElement("option");
    taskOption.value = cat.id;
    taskOption.textContent = cat.name;
    taskCategorySelect.appendChild(taskOption);

    const filterOption = document.createElement("option");
    filterOption.value = cat.id;
    filterOption.textContent = cat.name;
    filterCategorySelect.appendChild(filterOption);
  });

  if (previousTaskCat) taskCategorySelect.value = previousTaskCat;
  if (previousFilterCat) filterCategorySelect.value = previousFilterCat;
}

async function createCategory(name) {
  const response = await fetch(restUrl("/categories"), {
    method: "POST",
    headers: getHeaders(true),
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Could not create category: ${errText}`);
  }
  await fetchCategories();
}

function buildTasksQuery() {
  const params = ["select=*,categories(name)", "order=id.desc"];
  const selectedCategory = filterCategorySelect.value;
  const selectedStatus = filterStatusSelect.value;

  if (selectedCategory === "none") {
    params.push("category_id=is.null");
  } else if (selectedCategory !== "all") {
    params.push(`category_id=eq.${encodeURIComponent(selectedCategory)}`);
  }

  if (selectedStatus === "true" || selectedStatus === "false") {
    params.push(`completed=eq.${selectedStatus}`);
  }

  return `/tasks?${params.join("&")}`;
}

async function fetchTasks() {
  statusMessageEl.textContent = "Loading tasks...";
  const response = await fetch(restUrl(buildTasksQuery()), {
    headers: getHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to fetch tasks");
  }
  const tasks = await response.json();
  renderTasks(tasks);
}

function renderTasks(tasks) {
  taskListEl.innerHTML = "";
  statusMessageEl.textContent = `Showing ${tasks.length} task(s).`;

  if (tasks.length === 0) {
    taskListEl.innerHTML = "<li class='task-desc'>No tasks match the current filter.</li>";
    return;
  }

  tasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = `task-item ${task.completed ? "completed" : ""}`;

    const categoryName = task.categories?.name || "Uncategorized";

    const contentDiv = document.createElement("div");
    const titleEl = document.createElement("h3");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;

    const descEl = document.createElement("p");
    descEl.className = "task-desc";
    descEl.textContent = task.description || "No description";

    const metaDiv = document.createElement("div");
    metaDiv.className = "task-meta";

    const catBadge = document.createElement("span");
    catBadge.className = "badge";
    catBadge.textContent = `Category: ${categoryName}`;

    const statusBadge = document.createElement("span");
    statusBadge.className = "badge";
    statusBadge.textContent = task.completed ? "Completed" : "Incomplete";

    metaDiv.appendChild(catBadge);
    metaDiv.appendChild(statusBadge);

    contentDiv.appendChild(titleEl);
    contentDiv.appendChild(descEl);
    contentDiv.appendChild(metaDiv);

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "task-actions";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "secondary";
    toggleBtn.textContent = task.completed ? "Mark Incomplete" : "Mark Complete";
    toggleBtn.addEventListener("click", () => toggleTaskCompleted(task));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startEditingTask(task));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "danger";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    actionsDiv.appendChild(toggleBtn);
    actionsDiv.appendChild(editBtn);
    actionsDiv.appendChild(deleteBtn);

    li.appendChild(contentDiv);
    li.appendChild(actionsDiv);
    taskListEl.appendChild(li);
  });
}

async function createTask(payload) {
  const response = await fetch(restUrl("/tasks"), {
    method: "POST",
    headers: getHeaders(true),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("Failed to create task");
  }
  await fetchTasks();
}

async function updateTask(id, payload) {
  const response = await fetch(restUrl(`/tasks?id=eq.${encodeURIComponent(id)}`), {
    method: "PATCH",
    headers: getHeaders(true),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("Failed to update task");
  }
  await fetchTasks();
}

async function toggleTaskCompleted(task) {
  await updateTask(task.id, { completed: !task.completed });
}

function startEditingTask(task) {
  editingTaskIdInput.value = task.id;
  taskTitleInput.value = task.title;
  taskDescriptionInput.value = task.description || "";
  taskCategorySelect.value = task.category_id ? String(task.category_id) : "";
  taskCompletedInput.checked = Boolean(task.completed);

  taskFormTitle.textContent = `Edit Task #${task.id}`;
  taskSubmitBtn.textContent = "Update Task";
  cancelEditBtn.classList.remove("hidden");
  taskTitleInput.focus();
}

function resetTaskForm() {
  editingTaskIdInput.value = "";
  taskForm.reset();
  taskFormTitle.textContent = "Create Task";
  taskSubmitBtn.textContent = "Save Task";
  cancelEditBtn.classList.add("hidden");
}

async function deleteTask(id) {
  const response = await fetch(restUrl(`/tasks?id=eq.${encodeURIComponent(id)}`), {
    method: "DELETE",
    headers: getHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to delete task");
  }
  await fetchTasks();
}

categoryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = categoryNameInput.value.trim();
  if (!name) return;
  try {
    await createCategory(name);
    categoryNameInput.value = "";
  } catch (err) {
    statusMessageEl.textContent = err.message;
  }
});

taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = taskTitleInput.value.trim();
  if (!title) return;

  const payload = {
    title,
    description: taskDescriptionInput.value.trim() || null,
    category_id: taskCategorySelect.value ? Number(taskCategorySelect.value) : null,
    completed: taskCompletedInput.checked,
  };

  const editingId = editingTaskIdInput.value;

  try {
    if (editingId) {
      await updateTask(editingId, payload);
    } else {
      await createTask(payload);
    }
    resetTaskForm();
  } catch (err) {
    statusMessageEl.textContent = err.message;
  }
});

cancelEditBtn.addEventListener("click", resetTaskForm);
filterCategorySelect.addEventListener("change", () => fetchTasks().catch(console.error));
filterStatusSelect.addEventListener("change", () => fetchTasks().catch(console.error));

resetFiltersBtn.addEventListener("click", () => {
  filterCategorySelect.value = "all";
  filterStatusSelect.value = "all";
  fetchTasks().catch(console.error);
});

async function init() {
  try {
    await loadConfig();
    await fetchCategories();
    await fetchTasks();
  } catch (err) {
    statusMessageEl.textContent = `Initialization error: ${err.message}`;
  }
}

init();