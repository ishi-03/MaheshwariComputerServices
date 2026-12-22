import { useEffect, useMemo, useState } from "react";
import Loader from "../../components/Loader";
import { toast } from "react-toastify";
import { FiTrash2, FiEdit2, FiCheck, FiX, FiUsers, FiSearch, FiShield, FiMail } from "react-icons/fi";
import {
  useGetUsersQuery,
  useDeleteUserMutation,
  useUpdateUserMutation,
} from "../../redux/api/usersApiSlice";
import Message from "../../components/Message";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { getErrorMessage } from "../../Utils/errors";

const UserList = () => {
  useDocumentTitle("Users");

  const { data: users, refetch, isLoading, error } = useGetUsersQuery();

  const [deleteUser] = useDeleteUserMutation();

  const [editableUserId, setEditableUserId] = useState(null);
  const [editableUserName, setEditableUserName] = useState("");
  const [editableUserEmail, setEditableUserEmail] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [updateUser] = useUpdateUserMutation();

  useEffect(() => {
    refetch();
  }, [refetch]);

  const deleteHandler = async (id) => {
    if (window.confirm("Are you sure you want to delete this user?")) {
      try {
        await deleteUser(id).unwrap();
        refetch();
        toast.success("User deleted successfully");
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    }
  };

  const toggleEdit = (id, username, email) => {
    setEditableUserId(id);
    setEditableUserName(username);
    setEditableUserEmail(email);
  };

  const cancelEdit = () => {
    setEditableUserId(null);
    setEditableUserName("");
    setEditableUserEmail("");
  };

  const updateHandler = async (id) => {
    try {
      await updateUser({
        userId: id,
        username: editableUserName,
        email: editableUserEmail,
      }).unwrap();
      setEditableUserId(null);
      refetch();
      toast.success("User updated successfully");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // Filter users based on search term (not re-run while typing in the inline edit fields)
  const filteredUsers = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return (
      users?.filter(
        (user) => (user.username || "").toLowerCase().includes(q) || (user.email || "").toLowerCase().includes(q)
      ) || []
    );
  }, [users, searchTerm]);

  const adminCount = useMemo(() => users?.filter((u) => u.isAdmin).length || 0, [users]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">People</p>
          <h1 className="section-title mt-1">Customers</h1>
          <p className="mt-1 text-sm text-ink-muted">View, edit and manage registered accounts.</p>
        </div>
        <div className="flex gap-3">
          <div className="card flex items-center gap-3 px-4 py-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <FiUsers />
            </span>
            <div>
              <p className="text-lg font-bold leading-none text-ink">{users?.length || 0}</p>
              <p className="text-xs text-ink-muted">Total users</p>
            </div>
          </div>
          <div className="card flex items-center gap-3 px-4 py-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-ink-soft">
              <FiShield />
            </span>
            <div>
              <p className="text-lg font-bold leading-none text-ink">{adminCount}</p>
              <p className="text-xs text-ink-muted">Admins</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4">
          <div className="relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search users by name or email..."
              aria-label="Search users"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-10"
            />
          </div>
        </div>

        {isLoading ? (
          <Loader label="Loading users…" />
        ) : error ? (
          <div className="p-6">
            <Message variant="danger">{getErrorMessage(error, "Something went wrong.")}</Message>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <FiUsers size={24} />
            </span>
            <p className="mt-4 font-semibold text-ink">No users found</p>
            <p className="mt-1 text-sm text-ink-muted">
              {searchTerm ? "Try adjusting your search terms." : "No users available in the system."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">User ID</th>
                  <th scope="col" className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user) => {
                  const editing = editableUserId === user._id;
                  return (
                    <tr key={user._id}>
                      {/* Name */}
                      <td>
                        {editing ? (
                          <input
                            type="text"
                            value={editableUserName}
                            onChange={(e) => setEditableUserName(e.target.value)}
                            aria-label="Username"
                            className="input min-w-[160px] py-2"
                          />
                        ) : (
                          <div className="flex items-center gap-3">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                              {user.username?.charAt(0)?.toUpperCase() || "?"}
                            </span>
                            <span className="whitespace-nowrap font-semibold text-ink">{user.username}</span>
                          </div>
                        )}
                      </td>

                      {/* Email */}
                      <td>
                        {editing ? (
                          <input
                            type="email"
                            value={editableUserEmail}
                            onChange={(e) => setEditableUserEmail(e.target.value)}
                            aria-label="Email"
                            className="input min-w-[200px] py-2"
                          />
                        ) : (
                          <a
                            href={`mailto:${user.email}`}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink-soft hover:text-brand-600"
                          >
                            <FiMail className="text-slate-400" aria-hidden="true" /> {user.email}
                          </a>
                        )}
                      </td>

                      {/* Role */}
                      <td className="whitespace-nowrap">
                        {user.isAdmin ? (
                          <span className="badge-green">
                            <FiShield size={12} /> Admin
                          </span>
                        ) : (
                          <span className="badge-slate">Customer</span>
                        )}
                      </td>

                      {/* ID */}
                      <td>
                        <code className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-ink-muted">
                          {user._id}
                        </code>
                      </td>

                      {/* Actions */}
                      <td>
                        <div className="flex justify-end gap-1">
                          {editing ? (
                            <>
                              <button
                                onClick={() => updateHandler(user._id)}
                                className="btn-primary px-3 py-2"
                                title="Save changes"
                              >
                                <FiCheck /> Save
                              </button>
                              <button
                                onClick={cancelEdit}
                                className="btn-secondary px-3 py-2"
                                title="Cancel editing"
                                aria-label="Cancel editing"
                              >
                                <FiX aria-hidden="true" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => toggleEdit(user._id, user.username, user.email)}
                                className="btn-ghost px-2.5 py-2"
                                title="Edit user"
                                aria-label={`Edit ${user.username || "user"}`}
                              >
                                <FiEdit2 aria-hidden="true" />
                              </button>
                              {!user.isAdmin && (
                                <button
                                  onClick={() => deleteHandler(user._id)}
                                  className="btn-ghost px-2.5 py-2 hover:text-brand-600"
                                  title="Delete user"
                                  aria-label={`Delete ${user.username || "user"}`}
                                >
                                  <FiTrash2 aria-hidden="true" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserList;
