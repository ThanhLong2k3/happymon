import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import {
  Button,
  ColorPicker,
  Divider,
  Input,
  Popover,
  Select,
  Space,
  Tooltip,
  message,
} from "antd";
import {
  AlignCenterOutlined,
  AlignLeftOutlined,
  AlignRightOutlined,
  BoldOutlined,
  ClearOutlined,
  CodeOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  HighlightOutlined,
  ItalicOutlined,
  LinkOutlined,
  MenuOutlined,
  MinusOutlined,
  OrderedListOutlined,
  PictureOutlined,
  RedoOutlined,
  StrikethroughOutlined,
  TableOutlined,
  UnderlineOutlined,
  UndoOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { toRichHtml } from "../../../utils/richContent.js";
import MediaBrowserModal from "./MediaBrowserModal.jsx";

const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute("width") || element.style.width || null,
        renderHTML: (attributes) => {
          if (!attributes.width) return {};
          return {
            width: attributes.width,
            style: `width: ${attributes.width}; max-width: 100%; height: auto;`,
          };
        },
      },
    };
  },
});

const HEADING_OPTIONS = [
  { label: "Đoạn văn", value: "paragraph" },
  { label: "Tiêu đề 1 (H1)", value: "h1" },
  { label: "Tiêu đề 2 (H2)", value: "h2" },
  { label: "Tiêu đề 3 (H3)", value: "h3" },
  { label: "Tiêu đề 4 (H4)", value: "h4" },
];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export default function RichTextEditor({ value = "", onChange, token, apiFetch }) {
  const fileInputRef = useRef(null);
  const lastEmittedHtml = useRef(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [sourceMode, setSourceMode] = useState(false);
  const [sourceHtml, setSourceHtml] = useState("");
  const [uploading, setUploading] = useState(false);
  const [, forceToolbarUpdate] = useState(0);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        link: false,
        underline: false,
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),
      ResizableImage.configure({
        inline: false,
        allowBase64: false,
      }),
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder: "Nhập nội dung... Hỗ trợ định dạng đầy đủ, bảng biểu, dán ảnh hoặc chọn từ thư viện.",
      }),
    ],
    content: toRichHtml(value),
    onUpdate: ({ editor: instance }) => {
      const html = instance.getHTML();
      lastEmittedHtml.current = html;
      onChange?.(html);
    },
    onSelectionUpdate: () => {
      forceToolbarUpdate((tick) => tick + 1);
    },
    onTransaction: () => {
      forceToolbarUpdate((tick) => tick + 1);
    },
    editorProps: {
      attributes: {
        class: "rich-text-editor__surface tiptap-surface",
      },
      handlePaste: (_view, event) => {
        const imageItems = Array.from(event.clipboardData?.items || []).filter((item) =>
          item.type.startsWith("image/")
        );
        if (!imageItems.length) return false;
        event.preventDefault();
        imageItems.forEach((item) => {
          const file = item.getAsFile();
          if (file) uploadAndInsertImage(file);
        });
        return true;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files || []).filter((file) =>
          file.type.startsWith("image/")
        );
        if (!files.length) return false;
        event.preventDefault();
        files.forEach((file) => uploadAndInsertImage(file));
        return true;
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    const nextHtml = toRichHtml(value);
    if (nextHtml === lastEmittedHtml.current) {
      lastEmittedHtml.current = null;
      return;
    }
    if (editor.getHTML() !== nextHtml) {
      editor.commands.setContent(nextHtml, false);
    }
    if (sourceMode) {
      setSourceHtml(nextHtml);
    }
  }, [value, editor, sourceMode]);

  async function uploadAndInsertImage(file) {
    if (!file?.type.startsWith("image/")) return;
    if (file.size > MAX_IMAGE_SIZE) {
      message.error("Ảnh không được vượt quá 5 MB.");
      return;
    }

    setUploading(true);
    try {
      const response = await apiFetch("/api/admin/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": file.type,
        },
        body: file,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Tải ảnh lên thất bại.");
      }

      editor?.chain().focus().setImage({ src: result.url, alt: file.name || "Ảnh nội dung" }).run();
      message.success("Đã tải ảnh lên và chèn vào nội dung.");
    } catch (error) {
      if (!error.sessionExpired) {
        message.error(error.message || "Tải ảnh lên thất bại.");
      }
    } finally {
      setUploading(false);
    }
  }

  function getActiveHeading() {
    if (!editor) return "paragraph";
    for (const level of [1, 2, 3, 4]) {
      if (editor.isActive("heading", { level })) return `h${level}`;
    }
    return "paragraph";
  }

  function handleHeadingChange(val) {
    if (!editor) return;
    if (val === "paragraph") {
      editor.chain().focus().setParagraph().run();
      return;
    }
    const level = Number(val.replace("h", ""));
    editor.chain().focus().toggleHeading({ level }).run();
  }

  function openLinkPopover() {
    if (!editor) return;
    const previousUrl = editor.getAttributes("link").href || "";
    setLinkUrl(previousUrl);
    setLinkOpen(true);
  }

  function applyLink() {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      const normalized = /^(https?:\/\/|\/|mailto:|tel:|#)/i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
      editor.chain().focus().extendMarkRange("link").setLink({ href: normalized }).run();
    }
    setLinkOpen(false);
  }

  function toggleSourceMode() {
    if (!editor) return;
    if (!sourceMode) {
      setSourceHtml(editor.getHTML());
      setSourceMode(true);
    } else {
      const cleaned = toRichHtml(sourceHtml);
      editor.commands.setContent(cleaned, false);
      lastEmittedHtml.current = cleaned;
      onChange?.(cleaned);
      setSourceMode(false);
    }
  }

  const isImageSelected = Boolean(editor?.isActive("image"));
  const isInTable = Boolean(editor?.isActive("table"));

  const tablePopoverContent = (
    <Space direction="vertical" size={6} style={{ width: 190 }}>
      <Button
        size="small"
        block
        onClick={() =>
          editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
        }
      >
        Chèn bảng 3×3
      </Button>
      <Divider style={{ margin: "4px 0" }} />
      <Button
        size="small"
        block
        disabled={!isInTable}
        onClick={() => editor?.chain().focus().addRowAfter().run()}
      >
        + Thêm dòng dưới
      </Button>
      <Button
        size="small"
        block
        disabled={!isInTable}
        onClick={() => editor?.chain().focus().addColumnAfter().run()}
      >
        + Thêm cột phải
      </Button>
      <Button
        size="small"
        block
        danger
        disabled={!isInTable}
        onClick={() => editor?.chain().focus().deleteRow().run()}
      >
        Xóa dòng hiện tại
      </Button>
      <Button
        size="small"
        block
        danger
        disabled={!isInTable}
        onClick={() => editor?.chain().focus().deleteColumn().run()}
      >
        Xóa cột hiện tại
      </Button>
      <Button
        size="small"
        block
        danger
        disabled={!isInTable}
        onClick={() => editor?.chain().focus().deleteTable().run()}
      >
        Xóa toàn bộ bảng
      </Button>
    </Space>
  );

  const linkPopoverContent = (
    <Space direction="vertical" size={8} style={{ width: 260 }}>
      <Input
        size="small"
        placeholder="https://example.com hoặc /bai-viet"
        value={linkUrl}
        onChange={(event) => setLinkUrl(event.target.value)}
        onPressEnter={applyLink}
      />
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Button
          size="small"
          danger
          onClick={() => {
            editor?.chain().focus().extendMarkRange("link").unsetLink().run();
            setLinkOpen(false);
          }}
        >
          Gỡ liên kết
        </Button>
        <Button size="small" type="primary" onClick={applyLink}>
          Áp dụng
        </Button>
      </Space>
    </Space>
  );

  return (
    <div className="rich-text-editor">
      <div className="rich-text-editor__toolbar" role="toolbar" aria-label="Định dạng nội dung">
        <Tooltip title="Hoàn tác (Ctrl+Z)">
          <Button
            size="small"
            icon={<UndoOutlined />}
            disabled={sourceMode || !editor?.can().undo()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().undo().run()}
          />
        </Tooltip>
        <Tooltip title="Làm lại (Ctrl+Y)">
          <Button
            size="small"
            icon={<RedoOutlined />}
            disabled={sourceMode || !editor?.can().redo()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().redo().run()}
          />
        </Tooltip>

        <Select
          size="small"
          value={getActiveHeading()}
          options={HEADING_OPTIONS}
          onChange={handleHeadingChange}
          disabled={sourceMode}
          style={{ width: 140 }}
        />

        <Divider type="vertical" style={{ height: 22, margin: "0 2px" }} />

        <Tooltip title="In đậm (Ctrl+B)">
          <Button
            size="small"
            type={editor?.isActive("bold") ? "primary" : "default"}
            icon={<BoldOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          />
        </Tooltip>
        <Tooltip title="In nghiêng (Ctrl+I)">
          <Button
            size="small"
            type={editor?.isActive("italic") ? "primary" : "default"}
            icon={<ItalicOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          />
        </Tooltip>
        <Tooltip title="Gạch chân (Ctrl+U)">
          <Button
            size="small"
            type={editor?.isActive("underline") ? "primary" : "default"}
            icon={<UnderlineOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          />
        </Tooltip>
        <Tooltip title="Gạch ngang">
          <Button
            size="small"
            type={editor?.isActive("strike") ? "primary" : "default"}
            icon={<StrikethroughOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          />
        </Tooltip>

        <Tooltip title="Màu chữ">
          <ColorPicker
            size="small"
            disabled={sourceMode}
            value={editor?.getAttributes("textStyle").color || "#342d36"}
            onChange={(color) => {
              editor?.chain().focus().setColor(color.toHexString()).run();
            }}
          />
        </Tooltip>
        <Tooltip title="Tô nền chữ">
          <Button
            size="small"
            type={editor?.isActive("highlight") ? "primary" : "default"}
            icon={<HighlightOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleHighlight({ color: "#fef08a" }).run()}
          />
        </Tooltip>

        <Divider type="vertical" style={{ height: 22, margin: "0 2px" }} />

        <Tooltip title="Căn trái">
          <Button
            size="small"
            type={editor?.isActive({ textAlign: "left" }) ? "primary" : "default"}
            icon={<AlignLeftOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().setTextAlign("left").run()}
          />
        </Tooltip>
        <Tooltip title="Căn giữa">
          <Button
            size="small"
            type={editor?.isActive({ textAlign: "center" }) ? "primary" : "default"}
            icon={<AlignCenterOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().setTextAlign("center").run()}
          />
        </Tooltip>
        <Tooltip title="Căn phải">
          <Button
            size="small"
            type={editor?.isActive({ textAlign: "right" }) ? "primary" : "default"}
            icon={<AlignRightOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().setTextAlign("right").run()}
          />
        </Tooltip>
        <Tooltip title="Căn đều">
          <Button
            size="small"
            type={editor?.isActive({ textAlign: "justify" }) ? "primary" : "default"}
            icon={<MenuOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().setTextAlign("justify").run()}
          />
        </Tooltip>

        <Divider type="vertical" style={{ height: 22, margin: "0 2px" }} />

        <Tooltip title="Danh sách chấm">
          <Button
            size="small"
            type={editor?.isActive("bulletList") ? "primary" : "default"}
            icon={<UnorderedListOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          />
        </Tooltip>
        <Tooltip title="Danh sách đánh số">
          <Button
            size="small"
            type={editor?.isActive("orderedList") ? "primary" : "default"}
            icon={<OrderedListOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          />
        </Tooltip>
        <Tooltip title="Trích dẫn">
          <Button
            size="small"
            type={editor?.isActive("blockquote") ? "primary" : "default"}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            “ ”
          </Button>
        </Tooltip>
        <Tooltip title="Đường kẻ ngang">
          <Button
            size="small"
            icon={<MinusOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          />
        </Tooltip>

        <Popover
          content={tablePopoverContent}
          trigger="click"
          placement="bottomLeft"
        >
          <Tooltip title="Bảng biểu">
            <Button
              size="small"
              type={isInTable ? "primary" : "default"}
              icon={<TableOutlined />}
              disabled={sourceMode}
            >
              Bảng
            </Button>
          </Tooltip>
        </Popover>

        <Popover
          content={linkPopoverContent}
          trigger="click"
          open={linkOpen}
          onOpenChange={(visible) => {
            if (visible) openLinkPopover();
            else setLinkOpen(false);
          }}
        >
          <Tooltip title="Chèn / sửa liên kết">
            <Button
              size="small"
              type={editor?.isActive("link") ? "primary" : "default"}
              icon={<LinkOutlined />}
              disabled={sourceMode}
            />
          </Tooltip>
        </Popover>

        <Divider type="vertical" style={{ height: 22, margin: "0 2px" }} />

        <Tooltip title="Tải ảnh mới từ máy">
          <Button
            size="small"
            icon={<PictureOutlined />}
            loading={uploading}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
          >
            Tải ảnh
          </Button>
        </Tooltip>
        <Tooltip title="Duyệt thư viện ảnh đã tải lên & xóa ảnh cũ">
          <Button
            size="small"
            type="dashed"
            icon={<FolderOpenOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setMediaOpen(true)}
          >
            Thư viện ảnh
          </Button>
        </Tooltip>

        <Divider type="vertical" style={{ height: 22, margin: "0 2px" }} />

        <Tooltip title="Xóa định dạng">
          <Button
            size="small"
            icon={<ClearOutlined />}
            disabled={sourceMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
          />
        </Tooltip>
        <Tooltip title={sourceMode ? "Quay lại trình soạn thảo trực quan" : "Xem / sửa mã HTML"}>
          <Button
            size="small"
            type={sourceMode ? "primary" : "default"}
            icon={<CodeOutlined />}
            onClick={toggleSourceMode}
          >
            HTML
          </Button>
        </Tooltip>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) uploadAndInsertImage(file);
            event.target.value = "";
          }}
        />
      </div>

      {isImageSelected && !sourceMode && (
        <div className="rich-text-editor__image-bar">
          <span>Đang chọn ảnh:</span>
          {["25%", "50%", "75%", "100%"].map((size) => (
            <Button
              key={size}
              size="small"
              type={editor?.getAttributes("image").width === size ? "primary" : "default"}
              onClick={() => editor?.chain().focus().updateAttributes("image", { width: size }).run()}
            >
              {size}
            </Button>
          ))}
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => editor?.chain().focus().deleteSelection().run()}
          >
            Xóa ảnh khỏi bài
          </Button>
        </div>
      )}

      {sourceMode ? (
        <Input.TextArea
          className="rich-text-editor__source"
          value={sourceHtml}
          onChange={(event) => {
            const nextVal = event.target.value;
            setSourceHtml(nextVal);
            lastEmittedHtml.current = nextVal;
            onChange?.(nextVal);
          }}
          rows={12}
        />
      ) : (
        <EditorContent editor={editor} />
      )}

      <div className="rich-text-editor__hint">
        Mẹo: Dán ảnh (Ctrl+V) hoặc kéo thả ảnh vào khung soạn thảo; bấm <strong>Thư viện ảnh</strong> để duyệt hoặc xóa ảnh cũ trên máy chủ.
      </div>

      <MediaBrowserModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        token={token}
        apiFetch={apiFetch}
        title="Thư viện ảnh — Chọn để chèn hoặc xóa ảnh"
        onSelect={(url, item) => {
          editor?.chain().focus().setImage({ src: url, alt: item?.name || "Ảnh nội dung" }).run();
          setMediaOpen(false);
        }}
      />
    </div>
  );
}
