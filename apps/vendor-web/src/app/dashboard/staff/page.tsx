'use client';

import React, { useState, useEffect } from 'react';
import { useVendorAuth } from '../../../auth/VendorAuthContext';
import VendorNav from '../../../components/VendorNav';

export default function VendorStaffPage() {
  const { user, activeVendor } = useVendorAuth();

  const [staffList, setStaffList] = useState<any[]>([]);

  useEffect(() => {
    // Current user is the primary merchant / owner
    if (user) {
      setStaffList([
        {
          id: user.id,
          name: user.displayName || 'Primary Merchant',
          phone: user.phoneE164,
          role: activeVendor?.role || 'VENDOR_OWNER',
          status: 'ACTIVE',
          addedAt: '2026-10-11',
        },
      ]);
    }
  }, [user, activeVendor]);

  return (
    <VendorNav>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Staff & Team Permissions</h1>
          <p style={styles.subtitle}>
            Manage kitchen staff, order display operators, and merchant managers.
          </p>
        </div>

        <button
          onClick={() =>
            alert('Staff invitation via SMS will be enabled for multiple stall managers.')
          }
          style={styles.primaryBtn}
        >
          + Invite Team Member
        </button>
      </div>

      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Active Team Members</h2>

        <div style={styles.tableWrap}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.thRow}>
                <th style={styles.th}>Name</th>
                <th style={styles.th}>Contact Phone</th>
                <th style={styles.th}>Access Role</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map((member) => (
                <tr key={member.id} style={styles.tr}>
                  <td style={styles.td}>
                    <strong>{member.name}</strong>
                    {member.id === user?.id && <span style={styles.youBadge}>You</span>}
                  </td>
                  <td style={styles.td}>{member.phone || 'N/A'}</td>
                  <td style={styles.td}>
                    <span style={styles.roleTag}>
                      {member.role === 'VENDOR_OWNER' ? '👑 Stall Owner' : '👨‍🍳 Kitchen Staff'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <span style={styles.activeTag}>Active</span>
                  </td>
                  <td style={styles.td}>
                    <button disabled style={styles.actionBtn}>
                      Owner Account
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={styles.roleExplainerCard}>
        <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 12px', color: '#1B2420' }}>
          Role Permission Levels
        </h3>
        <div style={styles.roleGrid}>
          <div style={styles.roleItem}>
            <strong style={{ color: '#E94B2B' }}>Stall Owner</strong>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#59635E' }}>
              Full control over bank accounts, legal onboarding, menu pricing, stall pause, and
              staff invitations.
            </p>
          </div>
          <div style={styles.roleItem}>
            <strong style={{ color: '#1B2420' }}>Stall Manager</strong>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#59635E' }}>
              Can update menu item availability, toggle pause during rush hours, and edit dish
              descriptions.
            </p>
          </div>
          <div style={styles.roleItem}>
            <strong style={{ color: '#1B2420' }}>Kitchen Operator</strong>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#59635E' }}>
              Dedicated display access to view incoming orders and toggle sold-out inventory items.
            </p>
          </div>
        </div>
      </div>
    </VendorNav>
  );
}

const styles: Record<string, any> = {
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '12px',
  },
  title: {
    fontSize: '26px',
    fontWeight: 800,
    color: '#1B2420',
    margin: '0 0 4px',
  },
  subtitle: {
    fontSize: '14px',
    color: '#59635E',
    margin: 0,
  },
  primaryBtn: {
    backgroundColor: '#E94B2B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '12px 20px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(233, 75, 43, 0.25)',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '24px',
    border: '1px solid #E2E8E5',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
    marginBottom: '24px',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#1B2420',
    margin: '0 0 16px',
  },
  tableWrap: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  thRow: {
    borderBottom: '2px solid #F0F4F2',
  },
  th: {
    padding: '12px 16px',
    fontSize: '12px',
    fontWeight: 700,
    color: '#59635E',
    textTransform: 'uppercase',
  },
  tr: {
    borderBottom: '1px solid #F0F4F2',
  },
  td: {
    padding: '16px',
    fontSize: '14px',
    color: '#1B2420',
  },
  youBadge: {
    backgroundColor: '#F0F4F2',
    color: '#59635E',
    fontSize: '10px',
    fontWeight: 700,
    padding: '2px 6px',
    borderRadius: '4px',
    marginLeft: '8px',
  },
  roleTag: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#1B2420',
  },
  activeTag: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    fontSize: '11px',
    fontWeight: 700,
    padding: '3px 8px',
    borderRadius: '20px',
  },
  actionBtn: {
    backgroundColor: '#F0F4F2',
    color: '#8A948F',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'not-allowed',
  },
  roleExplainerCard: {
    backgroundColor: '#F9FBFA',
    borderRadius: '16px',
    padding: '24px',
    border: '1px solid #E2E8E5',
  },
  roleGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '16px',
  },
  roleItem: {
    backgroundColor: '#FFFFFF',
    padding: '16px',
    borderRadius: '12px',
    border: '1px solid #E2E8E5',
  },
};
