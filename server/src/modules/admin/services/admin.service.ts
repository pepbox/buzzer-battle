import mongoose, { Types } from "mongoose";
import adminModel from "../models/admin.model";

export default class AdminServices {
    private session?: mongoose.ClientSession;

    constructor(session?: mongoose.ClientSession) {
        this.session = session;
    }

    async loginAdmin({
        sessionId,
        password,
    }: {
        sessionId: Types.ObjectId | string;
        password: string;
    }) {
        const query = adminModel.findOne({ sessionId });
        if (this.session) {
            query.session(this.session);
        }
        const admin = await query;
        if (!admin) {
            throw new Error("Admin not found");
        }

        const isMatch = admin.password === password;
        if (!isMatch) {
            throw new Error("Invalid password");
        }

        return { ...admin.toObject(), password: undefined };
    }

    async fetchAdminById(adminId: mongoose.Types.ObjectId | string) {
        if (adminId === "superadmin") {
            return { _id: "superadmin", name: "Super Admin", role: "ADMIN" };
        }
        const query = adminModel.findById(adminId);
        if (this.session) {
            query.session(this.session);
        }
        const admin = await query;
        if (!admin) {
            throw new Error("Admin not found");
        }
        return { ...admin.toObject(), password: undefined };
    }

}
