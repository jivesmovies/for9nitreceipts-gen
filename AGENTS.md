# Architecture rules
- Keep Cash App sample activity artwork in its own renderer with immutable demo labels included in image exports; draft photos are locally resized and embedded rather than persisted.
- Keep financial-platform identifiers and ordering plus restricted feature identifiers in `src/lib/platform-access.ts`; separate receipt selectors from the complete admin access catalogue.
- Enforce per-user generation and sending permissions in Cloud with an admin-only override table, checked credit RPC, and delivery checks; frontend checks alone cannot authorize generation or sending.
- Keep Crypto.com receipt artwork in its own renderer with global semantic color tokens so its four designs remain independent of the panel theme.
- Group admin receipt history by owner and open an owner-scoped receipt view so users' generated receipts remain separate.
- Render BTC and Binance status symbols and titles in one ReceiptStatus SVG and resolve inherited SVG styles before export; separate canvas text rendering shifts alignment.
- Keep panel form fields (inputs, select triggers) on the theme's foreground color; `text-white` on a light `bg-card` surface makes entered and example values unreadable, so reserve white text for dark receipt artwork and colored buttons.