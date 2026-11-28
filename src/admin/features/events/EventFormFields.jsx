import { Col, Form, Input, Row } from "antd";
import ImageUploadField from "../../shared/components/ImageUploadField.jsx";
import RichTextEditor from "../../shared/components/RichTextEditor.jsx";

const { TextArea } = Input;

export default function EventFormFields({ token, adminFetch }) {
  return (
    <Row gutter={[24, 12]}>
      <Col xs={24} lg={16}>
        <Form.Item
          name="title"
          label="Tên sự kiện"
          rules={[{ required: true, message: "Vui lòng nhập tên sự kiện" }]}
        >
          <Input size="large" placeholder="Nhập tên sự kiện..." />
        </Form.Item>
        <Form.Item name="content" label="Nội dung chi tiết sự kiện">
          <RichTextEditor token={token} apiFetch={adminFetch} />
        </Form.Item>
      </Col>

      <Col xs={24} lg={8}>
        <Form.Item
          name="slug"
          label="Đường dẫn (Slug URL)"
          rules={[{ required: true, message: "Vui lòng nhập slug" }]}
        >
          <Input placeholder="ten-su-kien" />
        </Form.Item>
        <Form.Item
          name="eventDate"
          label="Thời gian tổ chức"
          rules={[{ required: true, message: "Vui lòng chọn thời gian tổ chức" }]}
        >
          <Input type="datetime-local" />
        </Form.Item>
        <Form.Item
          name="location"
          label="Địa điểm"
          rules={[{ required: true, message: "Vui lòng nhập địa điểm" }]}
        >
          <Input placeholder="Địa điểm tổ chức sự kiện" />
        </Form.Item>
        <Form.Item name="featuredImage" label="Ảnh sự kiện">
          <ImageUploadField token={token} apiFetch={adminFetch} />
        </Form.Item>
        <Form.Item name="summary" label="Mô tả ngắn sự kiện">
          <TextArea rows={4} placeholder="Tóm tắt ngắn gọn về sự kiện..." />
        </Form.Item>
      </Col>
    </Row>
  );
}
