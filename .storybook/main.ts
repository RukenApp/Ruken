import type { StorybookConfig } from "@storybook/sveltekit";

const config: StorybookConfig = {
  stories: ["../src/stories/**/*.stories.svelte", "./SoundCue.stories.svelte"],
  framework: { name: "@storybook/sveltekit", options: {} },
  core: { disableTelemetry: true },
};
export default config;
