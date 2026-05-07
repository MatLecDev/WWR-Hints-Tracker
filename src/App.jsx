import { useState, useEffect, useRef } from "react";
import "./App.css"

function useGameData() {
    const [items, setItems] = useState([]);
    const [locations, setLocations] = useState([]);
    const [paths, setPaths] = useState([]);
    const [bosses, setBosses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        Promise.all([
            fetch("/data/items.json").then((r) => r.json()),
            fetch("/data/locations.json").then((r) => r.json()),
            fetch("/data/paths.json").then((r) => r.json()),
            fetch("/data/bosses.json").then((r) => r.json()),
        ])
            .then(([itemsData, locationsData, pathsData, bossesData]) => {
                setItems(itemsData.items.map((i) => i.label));
                setLocations(
                    Object.entries(locationsData.locations)
                        .flatMap(([location, subItems]) =>
                            subItems.map((sub) => `${location} - ${sub.label}`)
                        )
                        .sort()
                );
                setPaths(pathsData.paths.map((p) => p.label));
                setBosses(bossesData.bosses);
                setLoading(false);
            })
            .catch((err) => {
                setError(err.message);
                setLoading(false);
            });
    }, []);

    return { items, locations, bosses, paths, loading, error };
}

// --- Autocomplete Field ---
function AutocompleteField({ label, placeholder, value, onChange, onSelect, options }) {
    const [open, setOpen] = useState(false);
    const [focusedIdx, setFocusedIdx] = useState(-1);
    const inputRef = useRef(null);
    const dropdownRef = useRef(null);

    const filtered = value
        ? options.filter((o) => o.toLowerCase().includes(value.toLowerCase()))
        : options.slice(0, options.length);

    const showDrop = open && filtered.length > 0;

    function handleInput(e) {
        onChange(e.target.value);
        setOpen(true);
        setFocusedIdx(-1);
    }

    function handleSelect(val) {
        onSelect(val);
        setOpen(false);
        setFocusedIdx(-1);
    }

    function handleKeyDown(e) {
        if (!showDrop) return;
        if (e.key === "ArrowDown") { e.preventDefault(); setFocusedIdx((i) => Math.min(i + 1, filtered.length - 1)); }
        if (e.key === "ArrowUp")   { e.preventDefault(); setFocusedIdx((i) => Math.max(i - 1, 0)); }
        if (e.key === "Enter" && focusedIdx >= 0) handleSelect(filtered[focusedIdx]);
        if (e.key === "Escape") setOpen(false);
    }

    function highlight(text) {
        if (!value) return text;
        const idx = text.toLowerCase().indexOf(value.toLowerCase());
        if (idx === -1) return text;
        return (
            <>
                {text.slice(0, idx)}
                <span style={{ color: "#185FA5", fontWeight: 500 }}>{text.slice(idx, idx + value.length)}</span>
                {text.slice(idx + value.length)}
            </>
        );
    }

    useEffect(() => {
        function handleClickOutside(e) {
            if (inputRef.current && !inputRef.current.closest(".ac-field").contains(e.target)) {
                setOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (focusedIdx >= 0 && dropdownRef.current) {
            const item = dropdownRef.current.children[focusedIdx];
            item?.scrollIntoView({ block: "nearest" });
        }
    }, [focusedIdx]);

    return (
        <div className="ac-field" style={{ flex: 1, position: "relative" }}>
            <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>
                {label}
            </label>
            <input
                ref={inputRef}
                type="text"
                placeholder={placeholder}
                value={value}
                onChange={handleInput}
                onFocus={() => setOpen(true)}
                onKeyDown={handleKeyDown}
                autoComplete="off"
                style={{
                    width: "100%", height: 36, padding: "0 10px", fontSize: 14,
                    border: "0.5px solid var(--color-border-secondary)",
                    borderRadius: "var(--border-radius-md)",
                    background: "var(--color-background-primary)",
                    color: "var(--color-text-primary)",
                    outline: "none", fontFamily: "var(--font-sans)",
                }}
            />
            {showDrop && (
                <div
                    ref={dropdownRef}
                    style={{
                        position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0,
                        background: "var(--color-background-primary)",
                        border: "0.5px solid var(--color-border-secondary)",
                        borderRadius: "var(--border-radius-md)",
                        maxHeight: 350, overflowY: "auto", zIndex: 100,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                    }}
                >
                    {filtered.map((item, i) => (
                        <div
                            key={item}
                            onMouseDown={() => handleSelect(item)}
                            style={{
                                padding: "8px 12px", fontSize: 13, cursor: "pointer",
                                color: "var(--color-text-primary)",
                                borderBottom: "0.5px solid var(--color-border-tertiary)",
                                background: i === focusedIdx ? "var(--color-background-secondary)" : "transparent",
                            }}
                        >
                            {highlight(item)}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// --- Badge ---
function Badge({ children, color }) {
    const colors = {
        boss: { bg: "#FAECE7", text: "#993C1D" },
        item: { bg: "#E1F5EE", text: "#0F6E56" },
        path: { bg: "#E6F1FB", text: "#185FA5" },
        loc:  { bg: "#EEEDFE", text: "#3C3489" },
    };
    const c = colors[color] || colors.path;
    return (
        <span style={{
            display: "inline-flex", alignItems: "center",
            padding: "2px 10px", borderRadius: 99,
            fontSize: 12, fontWeight: 500,
            background: c.bg, color: c.text,
        }}>
      {children}
    </span>
    );
}

// --- Hint Table ---
function HintTable({ hints, cols, onDelete }) {
    if (hints.length === 0) {
        return <p style={{ textAlign: "center", padding: "1.5rem", color: "var(--color-text-tertiary)", fontSize: 13 }}>Aucun indice pour l'instant</p>;
    }
    return (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
            <tr>
                {cols.map((c) => (
                    <th key={c.key} style={{
                        textAlign: "left", padding: "6px 10px", fontSize: 11, fontWeight: 500,
                        color: "var(--color-text-tertiary)", letterSpacing: "0.05em", textTransform: "uppercase",
                        borderBottom: "0.5px solid var(--color-border-tertiary)",
                    }}>{c.label}</th>
                ))}
                <th />
            </tr>
            </thead>
            <tbody>
            {hints.map((h, i) => (
                <tr key={i}>
                    {cols.map((c, ci) => (
                        <td key={c.key} style={{ padding: "8px 10px", borderBottom: "0.5px solid var(--color-border-tertiary)" }}>
                            {ci === 1
                                ? <span style={{ color: "var(--color-text-tertiary)", fontSize: 13 }}>→</span>
                                : <Badge color={c.badgeColor}>{h[c.key]}</Badge>}
                        </td>
                    ))}
                    <td style={{ padding: "8px 10px", borderBottom: "0.5px solid var(--color-border-tertiary)", textAlign: "right" }}>
                        <button
                            onClick={() => onDelete(i)}
                            title="Supprimer"
                            style={{
                                background: "none", border: "none", cursor: "pointer",
                                color: "var(--color-text-tertiary)", fontSize: 15, padding: "2px 6px",
                                borderRadius: 4,
                            }}
                        >✕</button>
                    </td>
                </tr>
            ))}
            </tbody>
        </table>
    );
}

// --- Card wrapper ---
function Card({ icon, title, children }) {
    return (
        <div style={{
            background: "var(--color-background-primary)",
            border: "0.5px solid var(--color-border-tertiary)",
            borderRadius: "var(--border-radius-lg)",
            padding: "1rem 1.25rem",
            marginBottom: "1rem",
        }}>
            <div style={{
                display: "flex", alignItems: "center", gap: 8,
                marginBottom: "1rem", paddingBottom: "0.75rem",
                borderBottom: "0.5px solid var(--color-border-tertiary)",
            }}>
                <span style={{ fontSize: 18, color: "var(--color-text-secondary)" }}>{icon}</span>
                <h2 style={{ fontSize: 15, fontWeight: 500 }}>{title}</h2>
            </div>
            {children}
        </div>
    );
}

// --- Add Button ---
function AddButton({ disabled, onClick }) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            style={{

                height: 36, padding: "0 16px",
                border: "0.5px solid var(--color-border-secondary)",
                borderRadius: "var(--border-radius-md)",
                background: "transparent", color: "var(--color-text-primary)",
                fontSize: 13, cursor: disabled ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", gap: 6,
                fontFamily: "var(--font-sans)", opacity: disabled ? 0.4 : 1,
                whiteSpace: "nowrap",
            }}
        >
            + Ajouter
        </button>
    );
}

// --- Section label ---
function SectionLabel({ children }) {
    return (
        <p style={{
            fontSize: 11, fontWeight: 500, letterSpacing: "0.08em",
            textTransform: "uppercase", color: "var(--color-text-tertiary)",
            marginBottom: "0.75rem", marginTop: "1.25rem",
        }}>
            {children}
        </p>
    );
}

// --- Main App ---
export default function HintTracker() {
    const [path, setPath] = useState("");
    const [pathSel, setPathSel] = useState(false);
    const [boss, setBoss] = useState("");
    const [bossSel, setBossSel] = useState(false);
    const [pathHints, setPathHints] = useState([]);
    const [item, setItem] = useState("");
    const [itemSel, setItemSel] = useState(false);
    const [loc, setLoc] = useState("");
    const [locSel, setLocSel] = useState(false);
    const [itemHints, setItemHints] = useState([]);

    const datas = useGameData();

    function addPathHint() {
        if (!pathSel || !bossSel) return;
        setPathHints((prev) => [...prev, { path, boss }]);
        setPath(""); setBoss(""); setPathSel(false); setBossSel(false);
    }

    function addItemHint() {
        if (!itemSel || !locSel) return;
        setItemHints((prev) => [...prev, { item, loc }]);
        setItem(""); setLoc(""); setItemSel(false); setLocSel(false);
    }

    return (
        <div style={{ maxWidth: 700, padding: "0", fontFamily: "var(--font-sans)" }}>
            <div className="background">
                <img src="/assets/background.png" alt="" className="background-image"/>
                <span></span>
            </div>
            {/* Path → Boss */}
            <Card icon="📍" title="Path → Boss">
                <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                    <AutocompleteField
                        label="Path (location)"
                        placeholder="Ex: Dragon Roost Island..."
                        value={path}
                        onChange={(v) => { setPath(v); setPathSel(false); }}
                        onSelect={(v) => { setPath(v); setPathSel(true); }}
                        options={datas.paths}
                    />
                    <span style={{ color: "var(--color-text-tertiary)", fontSize: 13, paddingBottom: 8 }}>→</span>
                    <AutocompleteField
                        label="Boss"
                        placeholder="Ex: Gohma..."
                        value={boss}
                        onChange={(v) => { setBoss(v); setBossSel(false); }}
                        onSelect={(v) => { setBoss(v); setBossSel(true); }}
                        options={datas.bosses}
                    />
                    <div style={{ paddingBottom: 0 }}>
                        <AddButton disabled={!pathSel || !bossSel} onClick={addPathHint} />
                    </div>
                </div>
                <SectionLabel>Indices enregistrés</SectionLabel>
                <HintTable
                    hints={pathHints}
                    cols={[
                        { key: "path", label: "Path", badgeColor: "path" },
                        { key: "_arrow", label: "" },
                        { key: "boss", label: "Boss", badgeColor: "boss" },
                    ]}
                    onDelete={(i) => setPathHints((prev) => prev.filter((_, idx) => idx !== i))}
                />
            </Card>

            {/* Item → Location */}
            <Card icon="⚔️" title="Item → Location">
                <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                    <AutocompleteField
                        label="Item"
                        placeholder="Ex: Deku Leaf..."
                        value={item}
                        onChange={(v) => { setItem(v); setItemSel(false); }}
                        onSelect={(v) => { setItem(v); setItemSel(true); }}
                        options={datas.items}
                    />
                    <span style={{ color: "var(--color-text-tertiary)", fontSize: 13, paddingBottom: 8 }}>→</span>
                    <AutocompleteField
                        label="Location"
                        placeholder="Ex: Dragon Roost Cavern..."
                        value={loc}
                        onChange={(v) => { setLoc(v); setLocSel(false); }}
                        onSelect={(v) => { setLoc(v); setLocSel(true); }}
                        options={datas.locations}
                    />
                    <div style={{ paddingBottom: 0 }}>
                        <AddButton disabled={!itemSel || !locSel} onClick={addItemHint} />
                    </div>
                </div>
                <SectionLabel>Indices enregistrés</SectionLabel>
                <HintTable
                    hints={itemHints}
                    cols={[
                        { key: "item", label: "Item", badgeColor: "item" },
                        { key: "_arrow", label: "" },
                        { key: "loc", label: "Location", badgeColor: "loc" },
                    ]}
                    onDelete={(i) => setItemHints((prev) => prev.filter((_, idx) => idx !== i))}
                />
            </Card>

        </div>
    );
}