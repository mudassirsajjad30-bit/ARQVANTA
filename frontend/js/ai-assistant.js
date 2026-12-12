document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("messageInput");
    const sendBtn = document.getElementById("sendBtn");
    const messages = document.getElementById("messages");
    const welcome = document.getElementById("welcome");
    const newChatBtn = document.getElementById("newChatBtn");

    let busy = false;

    function addMessage(text, sender, mode) {
        const bubble = document.createElement("div");

        bubble.style.cssText = `
            max-width: 80%;
            width: fit-content;
            padding: 15px 18px;
            margin: 15px 0;
            border-radius: 12px;
            line-height: 1.7;
            font-size: 14px;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            ${sender === "user"
                ? "margin-left:auto;background:#192840;color:white;"
                : "margin-right:auto;background:white;color:#26344b;border:1px solid #e8eaf0;"}
        `;

        if (sender === "assistant" && mode === "demo") {
            const label = document.createElement("span");
            label.className = "demo-mode-label";
            label.textContent = "DEMO MODE - NOT LIVE AI";
            bubble.appendChild(label);
        }

        const content = document.createElement("div");
        content.textContent = text;
        bubble.appendChild(content);
        messages.appendChild(bubble);

        const area = document.querySelector(".chat-area");
        area.scrollTop = area.scrollHeight;
    }

    function showTyping() {
        const typing = document.createElement("div");
        typing.id = "typingIndicator";
        typing.setAttribute("role", "status");
        typing.setAttribute("aria-live", "polite");
        typing.textContent = "✦ AI Assistant is preparing a response...";
        typing.style.cssText = `
            color:#b58a43;
            font-size:13px;
            padding:15px 0;
        `;

        messages.appendChild(typing);
    }

    function hideTyping() {
        document.getElementById("typingIndicator")?.remove();
    }

    function setBusy(isBusy) {
        busy = isBusy;
        sendBtn.disabled = isBusy;
        sendBtn.setAttribute("aria-busy", String(isBusy));
    }

    function getDemoReply(message) {
        const text = message.toLowerCase();
        const isUrdu = /[\u0600-\u06FF]/u.test(message) ||
            /\b(kya|kaise|kitna|kitne|batao|chahiye|hai|karna)\b/u.test(text);
        const isCostQuestion = /\b(cost|estimate|budget|price|rate|qeemat|kharcha)\b/u.test(text);
        const isMaterialQuestion = /\b(brick|cement|sand|crush|steel|material|eent|sariya)\b/u.test(text);
        const isTimelineQuestion = /\b(timeline|schedule|stages|duration|time|marhala)\b/u.test(text);

        if (isUrdu) {
            if (isCostQuestion) {
                return "Tameer ka ibtidai budget banane ke liye city, plot size, covered area, floors aur grey structure ya finishing ki detail share karein. Exact market rates local suppliers se verify karein.";
            }

            if (isMaterialQuestion) {
                return "Materials ki miqdaar ka andaza lagane ke liye plot dimensions, covered area, floors aur structural drawings chahiye. Drawings ke baghair quantities sirf ibtidai andazay hongi.";
            }

            if (isTimelineQuestion) {
                return "Ghar ki tameer aam tor par planning, excavation, foundation, structure, brickwork, plumbing/electrical aur finishing ke marahil mein hoti hai. Muddat project size, mausam aur approvals par depend karti hai.";
            }

            return "Main construction planning, material estimates, budgeting aur timelines mein madad kar sakta hoon. Apna city, plot size aur construction requirement batayein.";
        }

        if (isCostQuestion) {
            return "For a preliminary construction budget, share the city, plot size, covered area, number of floors, and whether you need grey structure or complete finishing. Verify current rates with local suppliers.";
        }

        if (isMaterialQuestion) {
            return "For a useful material estimate, share plot dimensions, covered area, number of floors, and structural drawings. Quantities without drawings are preliminary only.";
        }

        if (isTimelineQuestion) {
            return "Typical stages are planning, site preparation, excavation, foundation, structure, brickwork, plumbing and electrical work, then finishing. Duration depends on project size, weather, labour, and approvals.";
        }

        return "I can help with construction planning, preliminary material estimates, budgeting, and timelines. Share your city, plot size, covered area, and what you plan to build.";
    }

    async function sendMessage() {
        const text = input.value.trim();

        if (!text || busy) return;

        setBusy(true);
        welcome.style.display = "none";

        addMessage(text, "user");

        input.value = "";
        showTyping();

        try {
            const response = await fetch("../../backend/api/ai-assistant.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message: text
                })
            });

            let data = null;
            try {
                data = await response.json();
            } catch {}

            if ((response.status === 400 || response.status === 405) && data?.error) {
                addMessage(data.error, "assistant");
                return;
            }

            if (
                response.ok &&
                data?.success === true &&
                typeof data.reply === "string" &&
                data.reply.trim()
            ) {
                addMessage(data.reply, "assistant", data.mode === "live" ? "live" : "demo");
                return;
            }

            addMessage(getDemoReply(text), "assistant", "demo");
        } catch {
            addMessage(getDemoReply(text), "assistant", "demo");
        } finally {
            hideTyping();
            setBusy(false);
            input.focus();
        }
    }

    sendBtn.addEventListener("click", sendMessage);

    input.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    });

    document.querySelectorAll(".suggestion").forEach(button => {
        button.addEventListener("click", () => {
            input.value = button.dataset.question;
            sendMessage();
        });
    });

    newChatBtn.addEventListener("click", () => {
        if (busy) return;

        messages.innerHTML = "";
        welcome.style.display = "block";
        input.value = "";
        input.focus();
    });
});
