export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "ANTHROPIC_API_KEY is not configured.",
    });
  }

  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Messages are required." });
  }

  const safeMessages = messages
    .slice(-20)
    .filter(
      (message) =>
        message &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim()
    )
    .map((message) => ({
      role: message.role,
      content: message.content.trim().slice(0, 4000),
    }));

  if (!safeMessages.length) {
    return res.status(400).json({ error: "A valid message is required." });
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 800,
        system:
          "You are the DRIFT GRID website assistant. Help visitors learn about DRIFT GRID, its e-commerce platform services, launch plans, and project inquiries. Be concise, friendly, and accurate. Direct visitors to contact@driftgrid.com for project proposals or detailed pricing.",
        messages: safeMessages,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "The Claude API request failed.",
      });
    }

    const text = data.content?.map((item) => item.text || "").join("") || "";
    return res.status(200).json({ response: text });
  } catch (error) {
    return res.status(502).json({
      error: "Unable to reach the Claude API.",
    });
  }
}
