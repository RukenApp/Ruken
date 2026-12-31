<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { COUNTRIES } from "../features/accounts/accounts.browser.ts";
  import AddressField from "../lib/ui/AddressField.svelte";
  import BirthdayField from "../lib/ui/BirthdayField.svelte";
  import Calendar from "../lib/ui/Calendar.svelte";
  import Button from "../lib/ui/Button.svelte";
  import CardForm from "../lib/ui/CardForm.svelte";
  import CodeBoxes from "../lib/ui/CodeBoxes.svelte";
  import CropBox from "../lib/ui/CropBox.svelte";
  import FieldError from "../lib/ui/FieldError.svelte";
  import FilePicker from "../lib/ui/FilePicker.svelte";
  import Hint from "../lib/ui/Hint.svelte";
  import Note from "../lib/ui/Note.svelte";
  import PasswordField from "../lib/ui/PasswordField.svelte";
  import PhoneField from "../lib/ui/PhoneField.svelte";
  import PickerList from "../lib/ui/PickerList.svelte";
  import PriceList from "../lib/ui/PriceList.svelte";
  import SearchField from "../lib/ui/SearchField.svelte";
  import TextArea from "../lib/ui/TextArea.svelte";
  import TextField from "../lib/ui/TextField.svelte";
  import TickBox from "../lib/ui/TickBox.svelte";
  import TimePicker from "../lib/ui/TimePicker.svelte";
  import FormDemo from "./FormDemo.svelte";
  import CardFieldsDemo from "./CardFieldsDemo.svelte";
  import KeyboardDemo from "./KeyboardDemo.svelte";
  import Stage from "./Stage.svelte";
  import picture from "../../docs/mockups/player/brand-logo.png";

  // References: sheets.html (sign in, join, code), studio.html (prices, sale days), profile.html (picture). Words are
  // sample data.
  const { Story } = defineMeta({ title: "Fields/Fields" });
  const states = [
    "Alabama",
    "Alaska",
    "Arizona",
    "California",
    "Colorado",
    "Florida",
    "Georgia",
    "Texas",
    "Washington",
  ].map(label => ({ value: label, label }));
  const languages = [
    ["en", "English", ""],
    ["es", "Español", "Spanish"],
    ["pt", "Português", "Portuguese"],
    ["fr", "Français", "French"],
    ["de", "Deutsch", "German"],
    ["ja", "日本語", "Japanese"],
  ].map(([value = "", label = "", aside = ""]) => ({ value, label, aside }));
  const countries = COUNTRIES.map(({ name: label }) => ({ value: label, label }));
  const years = Array.from({ length: 100 }, (_, at) => 2013 - at);
  const prices = [
    ["$0.99", "$0.46"],
    ["$1.99", "$1.14"],
    ["$2.99", "$1.82"],
    ["$3.99", "$2.50"],
    ["$4.99", "$3.18"],
    ["$9.99", "$6.58"],
  ].map(([price = "", youGet = ""]) => ({ price, youGet }));
  const samplePrices: Record<string, string> = { US: "$2.99", MX: "MX$39", BR: "R$9.90", IN: "₹99", JP: "¥400" };
  const world = Object.entries(samplePrices).flatMap(([code, price]) => {
    const country = COUNTRIES.find(entry => entry.code === code);
    return country ? [{ country: country.name, price }] : [];
  });
</script>

<Story asChild name="TextField, blank">
  <Stage column><TextField label="Name your game" placeholder="Frog Island" /></Stage>
</Story>
<Story asChild name="TextField, typing">
  <Stage column><TextField label="Name your game" value="Frog Is" clear focusNow /></Stage>
</Story>
<Story asChild name="TextField, filled">
  <Stage column><TextField label="Name your game" value="Frog Island" clear hint="You can change it later." /></Stage>
</Story>
<Story asChild name="TextField, wrong">
  <Stage column>
    <TextField label="Email" value="sam@" type="email" error="That email looks unfinished. Check it and try again." />
  </Stage>
</Story>
<Story asChild name="TextField, full">
  <Stage column><TextField label="Name your game" value="The Very Long Frog" most={18} /></Stage>
</Story>
<Story asChild name="TextArea, blank">
  <Stage column><TextArea label="About your game" placeholder="What do players do?" most={300} /></Stage>
</Story>
<Story asChild name="TextArea, filled">
  <Stage column>
    <TextArea
      label="About your game"
      value="Hop between lily pads and find your way home before the rain."
      most={300}
    />
  </Stage>
</Story>
<Story asChild name="TextArea, typing">
  <Stage column>
    <TextArea label="About your game" value="Hop between lily" most={300} focusNow /><Button wide>Save</Button>
  </Stage>
</Story>
<Story asChild name="TextArea, wrong">
  <Stage column>
    <TextArea label="About your game" value="" most={300} error="Say a little about your game first." />
  </Stage>
</Story>
<Story asChild name="TickBox, off, on and wrong">
  <Stage column>
    <TickBox label="I own this work, or I may act for its owner." />
    <TickBox label="I own this work, or I may act for its owner." checked />
    <TickBox label="I own this work, or I may act for its owner." error="Tick this if it's true. We need it." />
  </Stage>
</Story>
<Story asChild name="TextArea, full">
  <Stage column><TextArea label="Your line" value="Hop home before the rain." most={25} /></Stage>
</Story>
<Story asChild name="SearchField, blank">
  <Stage column><SearchField label="Search" placeholder="Games and makers" /></Stage>
</Story>
<Story asChild name="SearchField, typing"><Stage column><SearchField label="Search" value="fro" /></Stage></Story>
<Story asChild name="SearchField, results">
  <Stage column><SearchField label="Search" value="frog" search="results" /></Stage>
</Story>
<Story asChild name="SearchField, looking">
  <Stage column><SearchField label="Search" value="frog" search="looking" /></Stage>
</Story>
<Story asChild name="SearchField, nothing found">
  <Stage column><SearchField label="Search" value="zzzq" search="nothing" /></Stage>
</Story>
<Story asChild name="SearchField, not working">
  <Stage column><SearchField label="Search" value="frog" search="failed" /></Stage>
</Story>
<Story asChild name="PhoneField, blank"><Stage column><PhoneField placeholder="Your phone number" /></Stage></Story>
<Story asChild name="PhoneField, filled"><Stage column><PhoneField value="(555) 201-0142" /></Stage></Story>
<Story asChild name="PhoneField, too short">
  <Stage column>
    <PhoneField value="(555) 201" error="That phone number looks too short. Check it and try again." />
  </Stage>
</Story>
<Story asChild name="PhoneField, taken">
  <Stage column>
    <PhoneField value="(555) 201-0142" error="An account already uses this number. Sign in instead." />
  </Stage>
</Story>
<Story asChild name="PhoneField, country not open yet">
  <Stage column><PhoneField value="20 1234 5678" country="+20" notOpen /></Stage>
</Story>
<Story asChild name="PasswordField, blank">
  <Stage column><PasswordField label="Password" placeholder="Your password" /></Stage>
</Story>
<Story asChild name="PasswordField, typed">
  <Stage column><PasswordField label="Password" value="hop-hop-frog" /></Stage>
</Story>
<Story asChild name="PasswordField, too short">
  <Stage column><PasswordField label="Pick a password" value="frog" fresh error="Use 8 letters or more." /></Stage>
</Story>
<Story asChild name="PasswordField, wrong">
  <Stage column>
    <PasswordField
      label="Password"
      value="hop-hop"
      error="That password doesn't match. Try again, or use Forgot your password."
    />
  </Stage>
</Story>
<Story asChild name="PasswordField, locked" tags={["display"]}>
  <Stage column><PasswordField label="Password" value="hop" locked /></Stage>
</Story>
<Story asChild name="CodeBoxes, waiting"><Stage column><CodeBoxes value="31" waitLeft={24} /></Stage></Story>
<Story asChild name="CodeBoxes, checking"><Stage column><CodeBoxes value="314159" now="checking" /></Stage></Story>
<Story asChild name="CodeBoxes, right" tags={["display"]}>
  <Stage column><CodeBoxes value="314159" now="right" /></Stage>
</Story>
<Story asChild name="CodeBoxes, wrong"><Stage column><CodeBoxes value="314150" now="wrong" /></Stage></Story>
<Story asChild name="CodeBoxes, too old"><Stage column><CodeBoxes value="314159" now="tooOld" /></Stage></Story>
<Story asChild name="CodeBoxes, too many"><Stage column><CodeBoxes value="314150" now="tooMany" /></Stage></Story>
<Story asChild name="CodeBoxes, resent"><Stage column><CodeBoxes now="resent" waitLeft={30} /></Stage></Story>
<Story asChild name="BirthdayField, none picked">
  <Stage column><BirthdayField label="Your birthday" {years} hint="We only use it to check your age." /></Stage>
</Story>
<Story asChild name="BirthdayField, picked">
  <Stage column><BirthdayField label="Your birthday" month="4" day="12" year="2001" {years} /></Stage>
</Story>
<Story asChild name="AddressField, free">
  <Stage column><AddressField label="Your page's address" value="pixelfern" /></Stage>
</Story>
<Story asChild name="AddressField, taken">
  <Stage column>
    <AddressField
      label="Your page's address"
      value="frog"
      taken
      suggestions={["frog.games", "frogmaker", "frog2026"]}
    />
  </Stage>
</Story>
<Story asChild name="AddressField, picked a suggestion">
  <Stage column><AddressField label="Your page's address" value="frogmaker" picked /></Stage>
</Story>
<Story asChild name="AddressField, letters numbers and dots only">
  <Stage column><AddressField label="Your page's address" value="pixel fern!" /></Stage>
</Story>
<Story asChild name="PickerList, country">
  <Stage column><PickerList label="Country" choices={countries} picked="Canada" /></Stage>
</Story>
<Story asChild name="PickerList, year">
  <Stage column>
    <PickerList
      label="Year"
      choices={years.slice(0, 30).map(one => ({ value: String(one), label: String(one) }))}
      search={false}
    />
  </Stage>
</Story>
<Story asChild name="PickerList, state or province">
  <Stage column><PickerList label="State" choices={states} picked="Texas" /></Stage>
</Story>
<Story asChild name="PickerList, language">
  <Stage column><PickerList label="Language" choices={languages} picked="en" /></Stage>
</Story>
<Story asChild name="CardForm, loading"><Stage column><CardForm now="loading" /></Stage></Story>
<Story asChild name="CardForm, didn't load"><Stage column><CardForm now="failed" /></Stage></Story>
<Story asChild name="CardForm, blank"><Stage column><CardForm /></Stage></Story>
<Story asChild name="CardForm, filled">
  <Stage column>
    <CardForm now="filled" number="4242 4242 4242 4242" expires="04 / 29" code="123" name="Sam Rivera" />
  </Stage>
</Story>
<Story asChild name="CardForm, wrong number">
  <Stage column><CardForm now="wrong" number="4242 4242 4242" expires="04 / 29" /></Stage>
</Story>
<Story asChild name="FilePicker, none"><Stage column><FilePicker accept=".zip" /></Stage></Story>
<Story asChild name="FilePicker, refused">
  <Stage column><FilePicker accept=".zip" now="refused" why="noIndex" /></Stage>
</Story>
<Story asChild name="FilePicker, going">
  <Stage column><FilePicker accept="video/*" now="going" percent={42} name="frog-island-trailer.mp4" /></Stage>
</Story>
<Story asChild name="FilePicker, up" tags={["display"]}>
  <Stage column><FilePicker accept="video/*" now="up" name="frog-island-trailer.mp4" /></Stage>
</Story>
<Story asChild name="FilePicker, failed">
  <Stage column><FilePicker accept="video/*" now="failed" name="frog-island-trailer.mp4" /></Stage>
</Story>
<Story asChild name="CropBox, as picked"><Stage column><CropBox src={picture} /></Stage></Story>
<Story asChild name="CropBox, bigger"><Stage column><CropBox src={picture} size={1.75} /></Stage></Story>
<Story asChild name="PriceList, picked">
  <Stage column>
    <PriceList
      label="Price"
      {prices}
      picked="$1.99"
      hint="You get about $1.14 from each $1.99 sale. Card fees and tax come off first, then you keep 70%."
      oncountries={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="PriceList, around the world" tags={["display"]}>
  <Stage column><PriceList label="Price" {prices} countries={world} /></Stage>
</Story>
<Story asChild name="Calendar, one day">
  <Stage column><Calendar label="Pick a day" shown="2026-12" from="2026-12-18" first="2026-12-12" /></Stage>
</Story>
<Story asChild name="Calendar, with a last day">
  <Stage column>
    <Calendar label="Pick a day" shown="2026-12" from="2026-12-18" first="2026-12-12" last="2026-12-23" />
  </Stage>
</Story>
<Story asChild name="Calendar, sale days">
  <Stage column>
    <Calendar label="Pick the sale days" shown="2026-12" from="2026-12-12" to="2026-12-15" range first="2026-12-12" />
  </Stage>
</Story>
<Story asChild name="TimePicker, none picked">
  <Stage column><TimePicker label="Starts at" zone="Central Time" /></Stage>
</Story>
<Story asChild name="TimePicker, picked">
  <Stage column><TimePicker label="Starts at" hour="12" minute="00" half="pm" zone="Central Time" /></Stage>
</Story>
<Story asChild name="FieldError" tags={["display"]}>
  <Stage column><FieldError text="That code doesn't match. Check the text and try again." /></Stage>
</Story>
<Story asChild name="Hint" tags={["display"]}><Stage column><Hint text="You can change it later." /></Stage></Story>
<Story asChild name="Note" tags={["display"]}>
  <Stage column><Note>We'll text you a code to check it's your phone. You need to be 13 or older.</Note></Stage>
</Story>
<Story asChild name="GamepadKeyboard, letters" tags={["pad-only"]}>
  <Stage column pad><KeyboardDemo start="Frog" /></Stage>
</Story>
<Story asChild name="GamepadKeyboard, numbers" tags={["pad-only"]}>
  <Stage column pad><KeyboardDemo numbers start="55520" /></Stage>
</Story>
<Story asChild name="Form, blank"><Stage column><FormDemo /></Stage></Story>
<Story asChild name="Form, ready">
  <Stage column><FormDemo start="ready" name="Sam" words="I make frog games." /></Stage>
</Story>
<Story asChild name="Form, sending">
  <Stage column><FormDemo start="sending" name="Sam" words="I make frog games." answer="wait" /></Stage>
</Story>
<Story asChild name="Form, typing"><Stage column><FormDemo start="typing" name="Sam" /></Stage></Story>
<Story asChild name="Form, saved">
  <Stage column><FormDemo start="saved" name="Sam" words="I make frog games." /></Stage>
</Story>
<Story asChild name="Form, ready with what was wrong">
  <Stage column>
    <FormDemo
      start="ready"
      name="Sam the very long name frog"
      words="I make frog games."
      error="Pick a shorter name. 20 letters at most."
    />
  </Stage>
</Story>
<Story asChild name="Form, no connection">
  <Stage column><FormDemo start="noConnection" name="Sam" words="I make frog games." /></Stage>
</Story>
<Story asChild name="Form, locked">
  <Stage column><FormDemo start="locked" name="Sam" words="I make frog games." /></Stage>
</Story>
<Story asChild name="Card, with fields"><Stage><CardFieldsDemo /></Stage></Story>
<Story asChild name="Card, typing with the gamepad" tags={["pad-only"]}>
  <Stage pad><CardFieldsDemo typing /></Stage>
</Story>
<Story asChild name="CropBox wide"><Stage column><CropBox wide src={picture} /></Stage></Story>
