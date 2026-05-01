import api from './api';

const authService = {
  // Step 1 of login or signup — request OTP
  sendOTP: async (identifier) => {
    const { data } = await api.post('/auth/send-otp', { identifier });
    return data.data; // SendOTPResponse { message, dev_otp }
  },

  // Signup — OTP already sent to email/phone
  signup: async ({ name, email, phone, otp, role = 'customer', address = null }) => {
    const { data } = await api.post('/auth/signup', { name, email, phone, otp, role, address });
    return data.data; // UserResponse
  },

  // Login — OTP already sent to identifier
  login: async (identifier, otp) => {
    const { data } = await api.post('/auth/login', { identifier, otp });
    return data.data; // TokenResponse { access_token, refresh_token }
  },

  getMe: async () => {
    const { data } = await api.get('/auth/me');
    return data.data; // UserResponse
  },

  updateProfile: async ({ address, phone }) => {
    const { data } = await api.patch('/auth/me', { address, phone });
    return data.data; // UserResponse
  },

  listUsers: async ({ page = 1, page_size = 50, role } = {}) => {
    const params = { page, page_size };
    if (role) params.role = role;
    const { data } = await api.get('/auth/users', { params });
    return data.data;
  },
};

export default authService;
