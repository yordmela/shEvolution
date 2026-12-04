/** SRS §3.3 Exposure Chain + related structured-output schemas. */

export const exposureChainSchema = {
  type: "object",
  properties: {
    fragments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          post_ref: { type: "string" },
          clue_type: {
            type: "string",
            enum: [
              "school",
              "workplace",
              "home_area",
              "venue",
              "gym",
              "route",
              "schedule",
              "person_present",
              "vehicle",
              "other",
            ],
          },
          value: { type: "string" },
          method: {
            type: "string",
            enum: [
              "caption",
              "ocr",
              "exif_gps",
              "landmark",
              "visual",
              "timestamp",
            ],
          },
          confidence: { type: "number" },
          posted_at: { type: "string" },
        },
        required: [
          "id",
          "post_ref",
          "clue_type",
          "value",
          "method",
          "confidence",
          "posted_at",
        ],
      },
    },
    inferences: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          from: { type: "array", items: { type: "string" } },
          conclusion: { type: "string" },
          harm_type: {
            type: "string",
            enum: ["identity", "routine", "relationships", "whereabouts"],
          },
          risk: { type: "string", enum: ["low", "medium", "high"] },
          fix: {
            type: "object",
            properties: {
              type: {
                type: "string",
                enum: [
                  "delete",
                  "archive",
                  "remove_geotag",
                  "crop",
                  "restrict_audience",
                  "camera_location_off",
                  "delay_posting",
                ],
              },
              target: { type: "string" },
              instruction: { type: "string" },
            },
            required: ["type", "target", "instruction"],
          },
        },
        required: ["id", "from", "conclusion", "harm_type", "risk", "fix"],
      },
    },
  },
  required: ["fragments", "inferences"],
} as const;

export const gmailAlertsSchema = {
  type: "object",
  properties: {
    alerts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: [
              "new_signin",
              "password_change",
              "recovery_change",
              "breach_notice",
              "2fa_change",
              "other",
            ],
          },
          date: { type: "string" },
          sender: { type: "string" },
          evidence_snippet: { type: "string" },
          action: { type: "string" },
        },
        required: ["type", "date", "sender", "evidence_snippet", "action"],
      },
    },
  },
  required: ["alerts"],
} as const;

export const evidenceSummarySchema = {
  type: "object",
  properties: {
    incident_summary: { type: "string" },
    timeline: {
      type: "array",
      items: {
        type: "object",
        properties: {
          date: { type: "string" },
          event: { type: "string" },
          item_ids: { type: "array", items: { type: "string" } },
        },
        required: ["date", "event", "item_ids"],
      },
    },
    categories: { type: "array", items: { type: "string" } },
    applicable_provisions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          instrument: { type: "string" },
          article: { type: "string" },
        },
        required: ["instrument", "article"],
      },
    },
    index: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item_id: { type: "string" },
          description: { type: "string" },
        },
        required: ["item_id", "description"],
      },
    },
  },
  required: [
    "incident_summary",
    "timeline",
    "categories",
    "applicable_provisions",
    "index",
  ],
} as const;

export type ExposureChain = {
  fragments: Array<{
    id: string;
    post_ref: string;
    clue_type: string;
    value: string;
    method: string;
    confidence: number;
    posted_at: string;
  }>;
  inferences: Array<{
    id: string;
    from: string[];
    conclusion: string;
    harm_type: string;
    risk: "low" | "medium" | "high";
    fix: { type: string; target: string; instruction: string };
  }>;
};
