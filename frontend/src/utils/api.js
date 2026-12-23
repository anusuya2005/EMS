const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// One place for calling our server: adds the login token and reads the answer
export const api = async (path, { method = "GET", body, form } = {}) => {
    const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
    if (body) headers["Content-Type"] = "application/json";

    const response = await fetch(`${API}${path}`, { method, headers, body: form || (body && JSON.stringify(body)) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Something went wrong.");
    return data;
};

export const apiUrl = (path) => `${API}${path}`;
