import { useState } from "react";
import { Button, Form, Input, Modal, message } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { changePassword } from "./api.js";

export default function ChangePasswordModal({ open, onClose, token, apiFetch }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  async function handleFinish(values) {
    setSubmitting(true);
    try {
      const response = await changePassword(apiFetch, token, {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Đổi mật khẩu thất bại.");
      }
      message.success(result.message || "Đổi mật khẩu thành công.");
      form.resetFields();
      onClose();
    } catch (error) {
      if (!error.sessionExpired) {
        message.error(error.message || "Đổi mật khẩu thất bại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      title="Cài đặt tài khoản — Đổi mật khẩu"
      footer={null}
      width={440}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        style={{ marginTop: 16 }}
      >
        <Form.Item
          name="currentPassword"
          label="Mật khẩu hiện tại"
          rules={[{ required: true, message: "Vui lòng nhập mật khẩu hiện tại" }]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="Nhập mật khẩu hiện tại"
          />
        </Form.Item>

        <Form.Item
          name="newPassword"
          label="Mật khẩu mới"
          rules={[
            { required: true, message: "Vui lòng nhập mật khẩu mới" },
            { min: 6, message: "Mật khẩu mới phải có ít nhất 6 ký tự" },
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="Tối thiểu 6 ký tự"
          />
        </Form.Item>

        <Form.Item
          name="confirmPassword"
          label="Xác nhận mật khẩu mới"
          dependencies={["newPassword"]}
          rules={[
            { required: true, message: "Vui lòng xác nhận mật khẩu mới" },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue("newPassword") === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error("Mật khẩu xác nhận không khớp"));
              },
            }),
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="Nhập lại mật khẩu mới"
          />
        </Form.Item>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
          <Button
            onClick={() => {
              form.resetFields();
              onClose();
            }}
          >
            Hủy
          </Button>
          <Button type="primary" htmlType="submit" loading={submitting}>
            Cập nhật mật khẩu
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
