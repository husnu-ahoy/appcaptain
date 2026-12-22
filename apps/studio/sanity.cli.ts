import { defineCliConfig } from "sanity/cli";
import { DATASET, PROJECT_ID } from "./env";

export default defineCliConfig({
  api: { projectId: PROJECT_ID, dataset: DATASET },
  studioHost: "ahoyboat",
});
