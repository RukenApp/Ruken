<script lang="ts">
  import { RukenMoney } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<RukenMoney view={data.view} close={data.close} disputes={data.disputes} fix={data.fix} held={data.held} questions={data.questions} />
