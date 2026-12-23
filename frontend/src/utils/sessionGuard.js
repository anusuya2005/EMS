// If the server says the login is no longer valid (it lasts one day),
// forget it and go back to the sign-in page.
const normalFetch = window.fetch.bind(window);

window.fetch = async (input, options) => {
    const response = await normalFetch(input, options);
    const url = typeof input === "string" ? input : input.url || String(input);

    // a wrong password on the sign-in page is also 401, so leave that one alone
    if (response.status === 401 && localStorage.getItem("token") && !url.includes("/auth/login")) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.setItem("sessionEnded", "yes");
        window.location.assign("/login");
    }
    return response;
};
