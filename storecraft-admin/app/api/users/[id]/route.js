import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { MIN_ADMIN_PASSWORD_LENGTH, JWT_COOKIE_MAX_AGE_SEC, hashPassword, logActivity, signToken } from "@/lib/auth";
import { JWT_COOKIE_NAME } from "@/lib/constants";
import { refreshSessionState } from "@/lib/sessionGuard";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import { ASSIGNABLE_ROLES, normalizeRole } from "@/lib/permissions";
import User from "@/lib/models/User.model";
import { requestIp } from "@/lib/requestIp";

const OWNER_ROLES = ["owner", "superadmin"];

async function countActiveOwners() {
  return User.countDocuments({ role: { $in: OWNER_ROLES }, status: "active" });
}

export async function GET(request, context) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageUsers");
    if (denied) return denied;
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid id." }, { status: 400 });
    }
    await dbConnect();
    const doc = await User.findById(id).select("-password").lean();
    if (!doc) return NextResponse.json({ success: false, error: "Not found." }, { status: 404 });
    return NextResponse.json({
      success: true,
      user: { ...doc, role: normalizeRole(doc.role), roleRaw: doc.role },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load user." },
      { status: 500 }
    );
  }
}

export async function PUT(request, context) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageUsers");
    if (denied) return denied;
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid id." }, { status: 400 });
    }
    await dbConnect();
    const doc = await User.findById(id);
    if (!doc) return NextResponse.json({ success: false, error: "Not found." }, { status: 404 });

    const self = String(user.userId) === id;
    const body = await request.json();

    if (self && body.status === "inactive") {
      return NextResponse.json(
        { success: false, error: "You cannot deactivate your own account." },
        { status: 400 }
      );
    }
    if (self && body.role !== undefined && normalizeRole(body.role) !== normalizeRole(doc.role)) {
      return NextResponse.json(
        { success: false, error: "You cannot change your own role." },
        { status: 400 }
      );
    }

    const roleBefore = normalizeRole(doc.role);
    const statusBefore = doc.status;
    if (body.name !== undefined) doc.name = String(body.name || "").trim();
    if (body.email !== undefined) doc.email = String(body.email || "").trim().toLowerCase();
    if (!self && body.role !== undefined && ASSIGNABLE_ROLES.includes(body.role)) {
      const nextRole = body.role;
      if (OWNER_ROLES.includes(doc.role) && nextRole !== "owner") {
        const owners = await countActiveOwners();
        if (owners <= 1 && doc.status === "active") {
          return NextResponse.json(
            { success: false, error: "Cannot demote the last owner." },
            { status: 400 }
          );
        }
      }
      doc.role = nextRole;
    }
    if (body.status !== undefined) {
      if (
        body.status === "inactive" &&
        OWNER_ROLES.includes(doc.role) &&
        doc.status === "active"
      ) {
        const owners = await countActiveOwners();
        if (owners <= 1) {
          return NextResponse.json(
            { success: false, error: "Cannot deactivate the last owner." },
            { status: 400 }
          );
        }
      }
      doc.status = body.status === "inactive" ? "inactive" : "active";
    }

    const pwd = String(body.password || "").trim();
    if (pwd) {
      if (pwd.length < MIN_ADMIN_PASSWORD_LENGTH) {
        return NextResponse.json(
          { success: false, error: `Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.` },
          { status: 400 }
        );
      }
      doc.password = await hashPassword(pwd);
    }

    // A new password, role or switch-off signs this account out everywhere.
    const endSessions = Boolean(pwd) || normalizeRole(doc.role) !== roleBefore || doc.status !== statusBefore;
    if (endSessions) doc.sessionsValidAfter = new Date();

    await doc.save();
    if (endSessions) await refreshSessionState(id);
    await logActivity({
      user: user.userId,
      userName: user.name || "Admin",
      action: `User updated: ${doc.email}`,
      resource: "User",
      resourceId: id,
      type: "user",
      ip: requestIp(request),
    });
    const lean = await User.findById(id).select("-password").lean();
    const response = NextResponse.json({
      success: true,
      user: { ...lean, role: normalizeRole(lean.role), roleRaw: lean.role },
    });
    if (self && endSessions) {
      // Keep the person who changed their own password signed in on this device.
      response.cookies.set(
        JWT_COOKIE_NAME,
        signToken({ userId: id, name: doc.name, email: doc.email, role: normalizeRole(doc.role) }),
        {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: JWT_COOKIE_MAX_AGE_SEC,
        }
      );
    }
    return response;
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json({ success: false, error: "Email already in use." }, { status: 400 });
    }
    return NextResponse.json(
      { success: false, error: error.message || "Update failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageUsers");
    if (denied) return denied;
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid id." }, { status: 400 });
    }
    if (String(user.userId) === id) {
      return NextResponse.json(
        { success: false, error: "You cannot delete your own account." },
        { status: 400 }
      );
    }
    await dbConnect();
    const doc = await User.findById(id);
    if (!doc) return NextResponse.json({ success: false, error: "Not found." }, { status: 404 });

    if (OWNER_ROLES.includes(doc.role) && doc.status === "active") {
      const owners = await countActiveOwners();
      if (owners <= 1) {
        return NextResponse.json(
          { success: false, error: "Cannot delete the last owner." },
          { status: 400 }
        );
      }
    }

    await User.deleteOne({ _id: id });
    await refreshSessionState(id);
    await logActivity({
      user: user.userId,
      userName: user.name || "Admin",
      action: `User deleted: ${doc.email}`,
      resource: "User",
      resourceId: id,
      type: "user",
      ip: requestIp(request),
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Delete failed." },
      { status: 500 }
    );
  }
}
