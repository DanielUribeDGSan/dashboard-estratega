import React from 'react';
import { DashboardLayout } from './layout/DashboardLayout';
import { NotificationsView } from './NotificationsView';
import { AccessGate } from './AccessGate';

export const NotificationsPage: React.FC = () => <AccessGate><DashboardLayout currentPath="/notifications"><NotificationsView /></DashboardLayout></AccessGate>;
