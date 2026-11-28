import { Col, Form, Input, Row, Select } from "antd";
import ImageUploadField from "../../shared/components/ImageUploadField.jsx";
import RichTextEditor from "../../shared/components/RichTextEditor.jsx";

const { TextArea } = Input;

export default function PostFormFields({ modalType, token, adminFetch }) {
  if (modalType !== "post") return null;

  return (
    <Row gutter={[24, 12]}>
      <Col xs={24} lg={16}>
        <Form.Item
          name="title"
          label="Tiêu đề bài viết"
          rules={[{ required: true, message: "Vui lòng nhập tiêu đề" }]}
        >
          <Input size="large" placeholder="Nhập tiêu đề bài viết / tin tức..." />
        </Form.Item>
        <Form.Item
          name="body"
          label="Nội dung chi tiết"
          rules={[{ required: true, message: "Vui lòng nhập nội dung" }]}
        >
          <RichTextEditor token={token} apiFetch={adminFetch} />
        </Form.Item>
      </Col>

      <Col xs={24} lg={8}>
        <Form.Item
          name="slug"
          label="Đường dẫn (Slug URL)"
          rules={[{ required: true, message: "Vui lòng nhập slug" }]}
        >
          <Input placeholder="tieu-de-bai-viet" />
        </Form.Item>
        <Form.Item name="category" label="Chuyên mục">
          <Select
            placeholder="Chọn chuyên mục"
            options={[
              { value: "Góc chia sẻ", label: "Góc chia sẻ" },
              { value: "Tin tức & sự kiện", label: "Tin tức & sự kiện" },
              { value: "Quỹ học bổng", label: "Quỹ học bổng" },
            ]}
          />
        </Form.Item>
        <Form.Item name="featuredImage" label="Hình ảnh nổi bật">
          <ImageUploadField token={token} apiFetch={adminFetch} />
        </Form.Item>
        <Form.Item name="excerpt" label="Tóm tắt ngắn (Excerpt)">
          <TextArea rows={4} placeholder="Mô tả ngắn hiển thị ở danh sách bài viết..." />
        </Form.Item>
      </Col>
    </Row>
  );
}
