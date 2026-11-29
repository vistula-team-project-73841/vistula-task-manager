let config;
let editingId = null;

const taskForm = document.getElementById("task-form");
const taskTitle = document.getElementById("task-title");
const taskDescription = document.getElementById("task-description");
const taskSubmit = document.getElementById("task-submit");
const taskList = document.getElementById("task-list");
const statusMessage = document.getElementById("status-message");
const cancelEdit = document.getElementById("cancel-edit");

function showStatus(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.className = isError ? "error" : "success";
}

async function apiRequest(endpoint = "", method = "GET", body = null) {
    const url =
        `${config.supabaseUrl}/rest/v1/${config.tableName}${endpoint}`;

    const headers = {
        "apikey": config.supabasePublishableKey,
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    };

    const options = {
        method: method,
        headers: headers
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
        throw new Error(await response.text());
    }

    const text = await response.text();

    return text ? JSON.parse(text) : null;
}

async function initialize() {
    try {
        const response = await fetch("./config.json");

        if (!response.ok) {
            throw new Error("Configuration could not be loaded.");
        }

        config = await response.json();

        await loadTasks();

    } catch (error) {
        showStatus("Initialization failed: " + error.message, true);
    }
}

async function loadTasks() {
    try {
        const tasks = await apiRequest("?select=*&order=id.asc");

        taskList.replaceChildren();

        if (tasks.length === 0) {
            taskList.textContent = "No tasks available.";
            return;
        }

        tasks.forEach(task => {
            renderTask(task);
        });

    } catch (error) {
        showStatus("Could not load tasks: " + error.message, true);
        throw error;
    }
}

function renderTask(task) {
    const item = document.createElement("div");

    item.className = task.completed
        ? "task-item completed"
        : "task-item incomplete";

    item.dataset.id = task.id;

    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = task.title;

    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description || "";

    const status = document.createElement("p");
    status.className = "task-status";
    status.textContent = task.completed
        ? "Completed"
        : "Incomplete";

    const editButton = document.createElement("button");
    editButton.className = "edit-task";
    editButton.textContent = "Edit";
    editButton.onclick = () => editTask(task.id);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-task";
    deleteButton.textContent = "Delete";
    deleteButton.onclick = () => deleteTask(task.id);

    const toggleButton = document.createElement("button");
    toggleButton.className = "toggle-task";
    toggleButton.textContent = task.completed
        ? "Mark Incomplete"
        : "Mark Complete";

    toggleButton.onclick = () =>
        toggleTask(task.id, task.completed);

    item.append(
        title,
        description,
        status,
        editButton,
        deleteButton,
        toggleButton
    );

    taskList.appendChild(item);
}

taskForm.addEventListener("submit", async event => {
    event.preventDefault();

    const title = taskTitle.value.trim();
    const description = taskDescription.value.trim();

    if (!title) {
        showStatus("Task title is required.", true);
        return;
    }

    taskSubmit.disabled = true;

    try {
        if (editingId === null) {
            await apiRequest("", "POST", {
                title: title,
                description: description,
                completed: false
            });

            showStatus("Task added successfully.");

        } else {
            await apiRequest(`?id=eq.${editingId}`, "PATCH", {
                title: title,
                description: description
            });

            showStatus("Task updated successfully.");
        }

        resetForm();
        await loadTasks();

    } catch (error) {
        showStatus("Could not save task: " + error.message, true);

    } finally {
        taskSubmit.disabled = false;
    }
});

async function editTask(id) {
    try {
        const tasks = await apiRequest(`?id=eq.${id}&select=*`);

        if (tasks.length === 0) {
            throw new Error("Task not found.");
        }

        const task = tasks[0];

        editingId = task.id;

        taskTitle.value = task.title;
        taskDescription.value = task.description || "";

        taskSubmit.textContent = "Save Changes";
        cancelEdit.hidden = false;

        taskTitle.focus();

        showStatus("Editing task.");

    } catch (error) {
        showStatus("Could not edit task: " + error.message, true);
    }
}

async function deleteTask(id) {
    try {
        await apiRequest(`?id=eq.${id}`, "DELETE");

        if (String(editingId) === String(id)) {
            resetForm();
        }

        await loadTasks();

        showStatus("Task deleted successfully.");

    } catch (error) {
        showStatus("Could not delete task: " + error.message, true);
    }
}

async function toggleTask(id, completed) {
    try {
        await apiRequest(`?id=eq.${id}`, "PATCH", {
            completed: !completed
        });

        await loadTasks();

        showStatus("Task status updated successfully.");

    } catch (error) {
        showStatus("Could not update status: " + error.message, true);
    }
}

function resetForm() {
    editingId = null;

    taskForm.reset();

    taskSubmit.textContent = "Add Task";
    cancelEdit.hidden = true;
}

cancelEdit.addEventListener("click", () => {
    resetForm();
    showStatus("Editing cancelled.");
});

initialize();