import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // production: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // `dev` is the long-lived development branch (Railway dev environment).
      // Any other new branch is temporary and expires on its own.
      return branch.name === "dev" ? {} : { ttl: "7d" };
    }
    return {};
  },
});
