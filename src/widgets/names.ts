/** The widgets' names, as in app.json. Android stores them with each placed widget, so don't rename them. */
export const WIDGETS = ['TodayWidget', 'ChecklistWidget', 'HabitWidget'] as const;

export type WidgetName = (typeof WIDGETS)[number];
