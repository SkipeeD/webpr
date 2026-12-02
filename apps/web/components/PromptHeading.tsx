import type { Prompt } from "@/lib/sample";

type Props = {
  prompt: Prompt;
  as?: "h1" | "p";
  size?: "display" | "title";
};

/** The target prompt in serif, its key words in italic accent. */
export function PromptHeading({
  prompt,
  as: Tag = "h1",
  size = "display",
}: Props) {
  return (
    <Tag className={`m-0 ${size === "display" ? "display-md" : "title"}`}>
      {prompt.lead} <em className="text-accent">{prompt.emphasis}</em>
    </Tag>
  );
}
