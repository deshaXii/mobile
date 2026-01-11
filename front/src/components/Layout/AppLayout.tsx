import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
  return (
    <div className="h-screen w-full">
      <Topbar />
      <div className="flex h-[calc(100vh-56px)]">
        <main className="flex-1 overflow-auto p-4">
          <Outlet />
        </main>
        <Sidebar />
      </div>
    </div>
  );
}
