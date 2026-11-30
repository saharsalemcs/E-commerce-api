// HTTP layer of the users module: read the request, call a service, send the
// response. Business rules live in user.service.js.
// Express 5 passes errors from async handlers to the error middleware, so no
// try/catch is needed here.
import { sendSuccess } from "../../common/utils/response.js";
import * as userService from "./user.service.js";

// GET /users/me
// `authenticate` already loaded the user, so there is nothing else to query.
export const getMeController = (req, res) => {
  sendSuccess(res, { data: { user: req.user } });
};

// POST /admin/users
export const createStaffUserController = async (req, res) => {
  const user = await userService.createStaffUser(req.validated.body);

  sendSuccess(res, { statusCode: 201, data: { user } });
};

// GET /admin/users
export const listUsersController = async (req, res) => {
  const { users, meta } = await userService.listUsers(req.validated.query);

  // `meta` carries page, limit, total and totalPages.
  sendSuccess(res, { data: { users }, meta });
};

// PATCH /admin/users/:id/role
export const changeUserRoleController = async (req, res) => {
  const user = await userService.changeUserRole({
    // Who is acting comes from the verified token, never from the client input.
    actorId: req.user.id,
    // Who is being changed comes from the URL.
    targetId: req.validated.params.id,
    role: req.validated.body.role,
  });

  sendSuccess(res, { data: { user } });
};

// PATCH /admin/users/:id/status
export const changeUserStatusController = async (req, res) => {
  const user = await userService.changeUserStatus({
    actorId: req.user.id,
    targetId: req.validated.params.id,
    isActive: req.validated.body.isActive,
  });

  sendSuccess(res, { data: { user } });
};

export const updateProfileController = async (req, res) => {
  const user = await userService.updateProfile(req.user.id, req.validated.body);

  sendSuccess(res, { data: { user } });
};

export const changePasswordController = async (req, res) => {
  const token = await userService.changePassword(
    req.user.id,
    req.validated.body,
  );

  sendSuccess(res, {
    data: { token },
  });
};
