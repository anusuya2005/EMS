import { useState } from "react";
import "./FilterBar.css";

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Ready-made date ranges an admin usually wants ("this week", "last month"...)
export const rangePresets = () => {
    const now = new Date();
    const today = ymd(now);
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const d7 = new Date(now);
    d7.setDate(now.getDate() - 6);
    const d30 = new Date(now);
    d30.setDate(now.getDate() - 29);
    return [
        { label: "Today", from: today, to: today },
        { label: "This week", from: ymd(monday), to: ymd(sunday) },
        { label: "Last 7 days", from: ymd(d7), to: today },
        { label: "This month", from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0)) },
        { label: "Last month", from: ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: ymd(new Date(now.getFullYear(), now.getMonth(), 0)) },
        { label: "Last 30 days", from: ymd(d30), to: today }
    ];
};

const asOption = (option) => (typeof option === "string" ? { value: option, label: option } : option);

/*
  One filter bar used on every list page.
    fields   : [{ key, label, type: "search"|"select"|"date"|"month"|"number", options, placeholder, allLabel, defaultValue }]
    values   : current filter values (an object)
    onChange : (key, value) => void     (use a functional setState: setFilters(p => ({...p, [key]: value})))
    onClear  : () => void
    tabs     : [{ value, label, count }]  status tabs with counts, controlled by values[tabKey]
    presets  : rangePresets()  quick date ranges, written into values.from / values.to
    summary  : text such as "Showing 3 of 12 employees"
*/
function FilterBar({ fields = [], values, onChange, onClear, tabs, tabKey, presets, summary }) {
    const [showAll, setShowAll] = useState(false);
    const visible = showAll || fields.length <= 4 ? fields : fields.slice(0, 3);
    const hidden = fields.length - visible.length;

    const chips = fields
        // a field that always has a value (like Month) is only a filter once it is changed
        .filter((field) => values[field.key] !== "" && values[field.key] != null && values[field.key] !== field.defaultValue)
        .map((field) => {
            const option = (field.options || []).map(asOption).find((o) => o.value === values[field.key]);
            let shown = option ? option.label : field.type === "search" ? `"${values[field.key]}"` : values[field.key];
            if (field.type === "month") shown = new Date(`${shown}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
            return { key: field.key, label: field.label, shown };
        });

    return (
        <section className="fb" aria-label="Filters">
            {tabs && (
                <div className="fb-tabs" role="tablist">
                    {tabs.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            role="tab"
                            aria-selected={values[tabKey] === tab.value}
                            className={`fb-tab ${values[tabKey] === tab.value ? "active" : ""}`}
                            onClick={() => onChange(tabKey, tab.value)}
                        >
                            {tab.label}
                            {tab.count != null && <span className="fb-count">{tab.count}</span>}
                        </button>
                    ))}
                </div>
            )}

            <div className="fb-fields">
                {visible.map((field) => (
                    <label key={field.key} className={`fb-field ${field.type === "search" ? "fb-search" : ""}`}>
                        <span>{field.label}</span>
                        {field.type === "select" ? (
                            <select value={values[field.key]} onChange={(e) => onChange(field.key, e.target.value)}>
                                <option value="">{field.allLabel || "All"}</option>
                                {(field.options || []).map(asOption).map((option) => (
                                    <option key={option.value} value={option.value}>{option.label}</option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type={field.type === "search" ? "search" : field.type}
                                value={values[field.key]}
                                placeholder={field.placeholder || ""}
                                min={field.min}
                                onChange={(e) => onChange(field.key, e.target.value)}
                            />
                        )}
                    </label>
                ))}
                {fields.length > 4 && (
                    <button type="button" className="fb-more" aria-expanded={showAll} onClick={() => setShowAll((open) => !open)}>
                        {showAll ? "Fewer filters" : `More filters (${hidden})`}
                    </button>
                )}
            </div>

            {presets && (showAll || fields.length <= 4) && (
                <div className="fb-presets">
                    <span>Quick range</span>
                    {presets.map((preset) => (
                        <button
                            key={preset.label}
                            type="button"
                            className={values.from === preset.from && values.to === preset.to ? "active" : ""}
                            onClick={() => { onChange("from", preset.from); onChange("to", preset.to); }}
                        >
                            {preset.label}
                        </button>
                    ))}
                </div>
            )}

            {(chips.length > 0 || summary) && (
                <div className="fb-footer">
                    <div className="fb-chips">
                        {chips.map((chip) => (
                            <button key={chip.key} type="button" className="fb-chip" onClick={() => onChange(chip.key, "")} title="Remove this filter">
                                <b>{chip.label}:</b> {chip.shown} <span aria-hidden="true">×</span>
                            </button>
                        ))}
                        {chips.length > 0 && <button type="button" className="fb-clear" onClick={onClear}>Clear all filters</button>}
                    </div>
                    {summary && <span className="fb-summary">{summary}</span>}
                </div>
            )}
        </section>
    );
}

export default FilterBar;
