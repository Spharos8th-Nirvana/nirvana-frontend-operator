"use client";

import Image from "@tiptap/extension-image";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";

/**
 * 공지 내용 HTML 에디터 (Tiptap). 사용자 사이트 글쓰기 에디터와 같은 기능·같은 버전입니다.
 * - 굵게 · 기울임 · 밑줄 · 소제목 · 목록 · 인용 · 링크 · 사진
 * - 쓴 내용은 HTML(editor.getHTML())로 바깥에 알립니다. 최종 HTML 정제는 백엔드가 합니다.
 */

/** 사진 파일을 올리고 본문에 넣을 주소를 돌려줍니다. 실패하면 null */
export type EditorImageUpload = (file: File) => Promise<string | null>;

type Props = {
  id: string;
  labelId: string;
  invalid?: boolean;
  describedBy?: string;
  /** 처음 보여 줄 HTML (수정 화면). 처음 한 번만 씁니다 */
  initialContent?: string;
  onImageUpload?: EditorImageUpload;
  onChange: (html: string) => void;
};

export function OperatorRichTextEditor({
  id,
  labelId,
  invalid = false,
  describedBy,
  initialContent,
  onImageUpload,
  onChange,
}: Props) {
  const editor = useEditor({
    content: initialContent,
    extensions: [
      StarterKit.configure({
        heading: { levels: [3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: { openOnClick: false, autolink: true, protocols: ["http", "https"] },
      }),
      Image.configure({ allowBase64: false, inline: false }),
    ],
    // 서버에서 미리 그리지 않고 브라우저에서 에디터를 만듭니다 (화면 불일치 오류 방지)
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
        // Tailwind 기본값이 목록·제목 모양을 지우므로 여기서 다시 줍니다. pb-14는 "연결된 주소" 줄 자리입니다
        class:
          "min-h-80 max-h-[70vh] overflow-y-auto px-4 pt-3.5 pb-14 text-base leading-relaxed text-zinc-900 outline-none [&_a]:text-emerald-800 [&_a]:underline [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-zinc-300 [&_blockquote]:pl-3 [&_blockquote]:text-zinc-600 [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-lg [&_h3]:font-bold [&_img]:my-3 [&_img]:h-auto [&_img]:max-h-80 [&_img]:max-w-full [&_img]:rounded-lg [&_img.ProseMirror-selectednode]:outline-2 [&_img.ProseMirror-selectednode]:outline-emerald-800 [&_li]:my-0.5 [&_p]:my-1.5 [&_ul]:list-disc [&_ul]:pl-6",
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  });

  // 오류 상태가 바뀌면 화면 읽기 프로그램용 속성을 갱신합니다 (editorProps는 처음 한 번만 적용)
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    dom.setAttribute("aria-invalid", String(invalid));
    if (describedBy) dom.setAttribute("aria-describedby", describedBy);
    else dom.removeAttribute("aria-describedby");
  }, [editor, invalid, describedBy]);

  return (
    <div
      className={`overflow-hidden rounded-md border bg-white focus-within:border-emerald-800 ${
        invalid ? "border-red-700" : "border-zinc-400"
      }`}
    >
      {editor ? (
        <>
          <Toolbar editor={editor} onImageUpload={onImageUpload} />
          <div className="relative">
            <EditorContent editor={editor} />
            <LinkBar editor={editor} />
          </div>
        </>
      ) : (
        // 에디터가 준비되기 전까지 같은 높이의 자리를 둡니다
        <div className="h-[368px]" aria-hidden="true" />
      )}
    </div>
  );
}

function ToolbarButton({
  label,
  isActive,
  disabled,
  onClick,
  children,
}: {
  label: string;
  isActive?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onClick}
      className={`flex size-9 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-800 ${
        isActive ? "bg-emerald-800 text-white" : "text-zinc-700 hover:bg-zinc-100"
      } disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    </button>
  );
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px bg-zinc-300" />;

function Toolbar({ editor, onImageUpload }: { editor: Editor; onImageUpload?: EditorImageUpload }) {
  // 커서가 움직이거나 글이 바뀔 때마다 지금 적용된 서식을 버튼 상태에 반영합니다
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      underline: current.isActive("underline"),
      heading: current.isActive("heading", { level: 3 }),
      bulletList: current.isActive("bulletList"),
      blockquote: current.isActive("blockquote"),
      link: current.isActive("link"),
    }),
  });
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const toggleLink = () => {
    if (active.link) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    const url = window.prompt("연결할 주소를 입력해 주세요. (https://로 시작)");
    if (!url) return;
    // http·https 주소만 넣습니다 (javascript: 같은 주소 차단)
    if (!/^https?:\/\//i.test(url.trim())) {
      window.alert("https:// 또는 http://로 시작하는 주소만 넣을 수 있어요.");
      return;
    }
    editor.chain().focus().setLink({ href: url.trim() }).run();
  };

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // 같은 파일을 다시 고를 수 있게
    if (!file || !onImageUpload) return;

    setUploading(true);
    try {
      const mediaUrl = await onImageUpload(file);
      if (mediaUrl) editor.chain().focus().setImage({ src: mediaUrl, alt: "" }).run();
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      role="toolbar"
      aria-label="글 서식"
      className="flex flex-wrap items-center gap-0.5 border-b border-zinc-300 bg-zinc-50 px-2 py-1.5"
    >
      <ToolbarButton
        label="굵게"
        isActive={active.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />
      </ToolbarButton>
      <ToolbarButton
        label="기울임"
        isActive={active.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <path d="M14 5h-4M14 19h-4M14 5l-4 14" />
      </ToolbarButton>
      <ToolbarButton
        label="밑줄"
        isActive={active.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14" />
      </ToolbarButton>

      <Divider />

      <ToolbarButton
        label="소제목"
        isActive={active.heading}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
      >
        <path d="M6 4v16M18 4v16M6 12h12" />
      </ToolbarButton>
      <ToolbarButton
        label="목록"
        isActive={active.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
      </ToolbarButton>
      <ToolbarButton
        label="인용"
        isActive={active.blockquote}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <path d="M7 7h4v6H5V9a2 2 0 0 1 2-2zM17 7h4v6h-6V9a2 2 0 0 1 2-2zM5 13v4M15 13v4" />
      </ToolbarButton>

      <Divider />

      <ToolbarButton label="링크" isActive={active.link} onClick={toggleLink}>
        <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
      </ToolbarButton>
      {onImageUpload && (
        <>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => void handleImageChange(event)}
          />
          <ToolbarButton
            label={uploading ? "사진 올리는 중" : "사진 넣기"}
            disabled={uploading}
            onClick={() => imageInputRef.current?.click()}
          >
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <circle cx="9" cy="10" r="1.5" />
            <path d="M21 16l-5-5-8 8" />
          </ToolbarButton>
        </>
      )}
    </div>
  );
}

/** 커서가 링크 위에 있으면 연결된 주소를 보여 주는 줄 (내용 칸 크기는 바뀌지 않게 겹쳐 띄움) */
function LinkBar({ editor }: { editor: Editor }) {
  const link = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      isActive: current.isActive("link"),
      href: (current.getAttributes("link").href as string | undefined) ?? "",
    }),
  });

  if (!link.isActive || !link.href) return null;

  return (
    <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 border-t border-zinc-300 bg-zinc-50 px-3 py-2 text-xs">
      <span className="shrink-0 text-zinc-500">연결된 주소</span>
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className="min-w-0 truncate text-emerald-800 underline"
      >
        {link.href}
      </a>
      <button
        type="button"
        onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}
        className="ml-auto shrink-0 rounded-md border border-zinc-400 px-2.5 py-1 font-semibold text-zinc-800 hover:bg-white"
      >
        링크 빼기
      </button>
    </div>
  );
}
