# Panel Modules, Folders, and Routes Inventory

Generated from live project files (`src/app`, `src/components`) and live database module tables (`admin_modules`, `manager_modules`, `staff_modules`).

## Summary
| Panel | App Folder | DB Modules (Active / Total) | Page Routes | API Routes | Components |
| :--- | :--- | :--- | ---: | ---: | ---: |
| Admin | `src/app/(admin-panel)/admin` | 87 / 88 | 123 | 118 | 24 |
| Manager | `src/app/(manager-panel)/manager` | 57 / 58 | 72 | 78 | 11 |
| Staff | `src/app/(staff-panel)/staff` | 50 / 52 | 65 | 71 | 9 |
| User | `src/app/(user-panel)` | N/A | 14 | 15 | 9 |

## 1. Admin Panel

- **App folder:** `src/app/(admin-panel)/admin`
- **API folder:** `src/app/api/admin`
- **Components folder:** `src/components/admin`
- **Registered DB modules (`admin_modules`):** 88 total (87 active, 1 inactive)
- **Page routes:** 123 | **Subfolders:** 122 | **API routes:** 118 | **Component files:** 24

### Registered Modules (`admin_modules`)

#### Overview
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 1 | `admin_dashboard` | Dashboard | `/admin` | Active |
| 2 | `admin_alerts` | Alerts | `/admin/alerts` | Active |

#### Sales
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 10 | `admin_parcel_sale` | Parcel Sale | `/admin/parcel-sale` | Active |
| 10 | `admin_sale` | POS Sale | `/admin/sale` | Active |
| 11 | `admin_orders` | All Orders | `/admin/orders` | Active |
| 12 | `admin_orders_pending` | Pending Orders | `/admin/orders/pending` | Active |
| 13 | `admin_orders_completed` | Completed Orders | `/admin/orders/completed` | Active |
| 14 | `admin_orders_cancelled` | Cancelled Orders | `/admin/orders/cancelled` | Active |
| 15 | `admin_orders_returned` | Returned Orders | `/admin/orders/returned` | Active |
| 16 | `admin_pathao` | Pathao Orders | `/admin/pathao` | Active |
| 16 | `admin_payments` | Payments | `/admin/payments` | Active |
| 16 | `admin_returns` | Returns | `/admin/returns` | Active |
| 17 | `admin_exchanges` | Exchanges | `/admin/exchanges` | Active |
| 17 | `admin_steadfast` | Steadfast Orders | `/admin/steadfast` | Active |
| 17 | `admin_vouchers` | Vouchers | `/admin/vouchers` | Active |
| 28 | `admin_delivery_zones` | Delivery Zones | `/admin/delivery-zones` | Active |

#### Finance & Equity
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 12 | `admin_branch_balances` | Branch Balances | `/admin/branch-balances` | Active |

#### Operations
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 15 | `admin_branches` | Branches | `/admin/branches` | Active |

#### Customers
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 20 | `admin_customers` | Customers | `/admin/customers` | Active |
| 21 | `admin_users` | Users | `/admin/users` | Active |

#### Products
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 30 | `admin_items` | Items | `/admin/items` | Active |
| 31 | `admin_items_units` | Item Units | `/admin/items/units` | Active |
| 32 | `admin_category` | Categories | `/admin/category` | Active |
| 33 | `admin_brands` | Brands | `/admin/brands` | Active |
| 34 | `admin_discounts` | Discounts | `/admin/discounts` | Active |
| 35 | `admin_price_tags` | Price Tags | `/admin/price-tags` | Active |

#### Purchases & Supply
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 40 | `admin_purchases` | Purchases | `/admin/purchases` | Active |
| 41 | `admin_suppliers` | Suppliers | `/admin/suppliers` | Active |

#### Finance
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 50 | `admin_balances` | Balances | `/admin/balances` | Active |
| 52 | `admin_expenses` | Expenses | `/admin/expenses` | Active |
| 53 | `admin_expenses_management` | Expense Management | `/admin/expenses/management` | Active |
| 54 | `admin_expenses_salary` | Salary Payment | `/admin/expenses/salary-payment` | Active |

#### Shares & Equity
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 60 | `admin_shareholders` | Shareholders | `/admin/shares-holders` | Active |
| 61 | `admin_wallets` | Wallets | `/admin/wallets` | Active |
| 62 | `admin_shares` | Shares | `/admin/shares` | Active |
| 63 | `admin_investments` | Investments | `/admin/investments` | Active |
| 64 | `admin_withdrawals` | Withdrawals | `/admin/withdrawals` | Active |
| 65 | `admin_profits` | Profits | `/admin/profits` | Active |
| 66 | `admin_profit_allocations` | Profit Allocations | `/admin/profit-allocations` | Active |

#### Support
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 70 | `admin_tickets` | Tickets | `/admin/tickets` | Active |
| 71 | `admin_live_chats` | Live Chats | `/admin/live-chats` | Active |
| 72 | `admin_contacts` | Contacts | `/admin/contacts` | Active |
| 73 | `admin_contacts_requests` | Contact Requests | `/admin/contacts/requests` | Active |
| 74 | `admin_contacts_reports` | Contact Reports | `/admin/contacts/reports` | Active |
| 75 | `admin_issues` | Issues | `/admin/issues` | Active |
| 76 | `admin_issues_manager` | Manager Issues | `/admin/issues/manager` | Active |
| 77 | `admin_issues_staff` | Staff Issues | `/admin/issues/staff` | Active |
| 82 | `admin_meta_chats` | Meta Chats | `/admin/meta-chats` | Inactive |

#### Social Chats
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 80 | `admin_meta_facebook` | Facebook Chats | `/admin/meta-chats/facebook` | Active |
| 81 | `admin_meta_instagram` | Instagram Chats | `/admin/meta-chats/instagram` | Active |
| 82 | `admin_meta_whatsapp` | WhatsApp Chats | `/admin/meta-chats/whatsapp` | Active |

#### Communication
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 90 | `admin_notices` | Notices | `/admin/notices` | Active |
| 91 | `admin_internal_notice` | Internal Notice | `/admin/internal-notice` | Active |
| 92 | `admin_mails` | Mails | `/admin/mails` | Active |
| 93 | `admin_notes` | Notes | `/admin/notes` | Active |

#### Reports
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 100 | `admin_reports` | All Reports | `/admin/reports` | Active |
| 101 | `admin_reports_sales` | Sales Report | `/admin/reports/sales` | Active |
| 102 | `admin_reports_expenses` | Expenses Report | `/admin/reports/expenses` | Active |
| 103 | `admin_reports_payments` | Payments Report | `/admin/reports/payments` | Active |
| 104 | `admin_reports_stocks` | Stocks Report | `/admin/reports/stocks` | Active |
| 105 | `admin_reports_salaries` | Salaries Report | `/admin/reports/salaries` | Active |
| 106 | `admin_reports_withdrawals` | Withdrawals Report | `/admin/reports/withdrawals` | Active |

#### Help Content
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 110 | `admin_faqs` | FAQs | `/admin/faqs` | Active |
| 111 | `admin_helps` | Helps | `/admin/helps` | Active |

#### HR & Access
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 120 | `admin_admins` | Admins | `/admin/admins` | Active |
| 122 | `admin_applications` | Applications | `/admin/applications` | Active |
| 123 | `admin_managers` | Managers | `/admin/managers` | Active |
| 124 | `admin_managers_designations` | Manager Designations | `/admin/managers/designations` | Active |
| 125 | `admin_managers_payroll` | Manager Payroll | `/admin/managers/payroll` | Active |
| 126 | `admin_managers_permissions` | Manager Permissions | `/admin/managers/permissions` | Active |
| 127 | `admin_managers_logs` | Manager Activity Logs | `/admin/managers/activity-logs` | Active |
| 128 | `admin_staffs` | Staffs | `/admin/staffs` | Active |
| 129 | `admin_staffs_designations` | Staff Designations | `/admin/staffs/designations` | Active |
| 130 | `admin_staffs_payrolls` | Staff Payrolls | `/admin/staffs/payrolls` | Active |
| 131 | `admin_staffs_permissions` | Staff Permissions | `/admin/staffs/permissions` | Active |
| 132 | `admin_staffs_logs` | Staff Activity Logs | `/admin/staffs/activity-logs` | Active |

#### System
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 126 | `admin_profile` | Profile | `/admin/profile` | Active |
| 140 | `admin_settings` | Settings | `/admin/settings` | Active |
| 141 | `admin_backup` | Backup | `/admin/backup` | Active |
| 142 | `admin_modules` | All Modules | `/admin/modules` | Active |
| 143 | `admin_modules_mgmt` | Admin Modules | `/admin/admin-modules` | Active |
| 144 | `manager_modules_mgmt` | Manager Modules | `/admin/manager-modules` | Active |
| 145 | `staff_modules_mgmt` | Staff Modules | `/admin/staff-modules` | Active |
| 146 | `admin_activity_logs` | Activity Logs | `/admin/activity-logs` | Active |
| 147 | `admin_login_logs` | Login Logs | `/admin/login-logs` | Active |
| 148 | `admin_devices` | Devices | `/admin/devices` | Active |
| 149 | `admin_spam_devices` | Spam Devices | `/admin/spam-devices` | Active |

#### Account
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 160 | `admin_profile_security` | Security | `/admin/profile/security` | Active |

### Page Folders & Routes
| Route | Folder | Page File |
| :--- | :--- | :--- |
| `/admin` | `src/app/(admin-panel)/admin` | `src/app/(admin-panel)/admin/page.jsx` |
| `/admin/activity-logs` | `src/app/(admin-panel)/admin/activity-logs` | `src/app/(admin-panel)/admin/activity-logs/page.jsx` |
| `/admin/admin-modules` | `src/app/(admin-panel)/admin/admin-modules` | `src/app/(admin-panel)/admin/admin-modules/page.jsx` |
| `/admin/admins` | `src/app/(admin-panel)/admin/admins` | `src/app/(admin-panel)/admin/admins/page.jsx` |
| `/admin/admins/[id]` | `src/app/(admin-panel)/admin/admins/[id]` | `src/app/(admin-panel)/admin/admins/[id]/page.jsx` |
| `/admin/alerts` | `src/app/(admin-panel)/admin/alerts` | `src/app/(admin-panel)/admin/alerts/page.jsx` |
| `/admin/applications` | `src/app/(admin-panel)/admin/applications` | `src/app/(admin-panel)/admin/applications/page.jsx` |
| `/admin/applications/[id]` | `src/app/(admin-panel)/admin/applications/[id]` | `src/app/(admin-panel)/admin/applications/[id]/page.jsx` |
| `/admin/backup` | `src/app/(admin-panel)/admin/backup` | `src/app/(admin-panel)/admin/backup/page.jsx` |
| `/admin/balances` | `src/app/(admin-panel)/admin/balances` | `src/app/(admin-panel)/admin/balances/page.jsx` |
| `/admin/branch-balances` | `src/app/(admin-panel)/admin/branch-balances` | `src/app/(admin-panel)/admin/branch-balances/page.jsx` |
| `/admin/branches` | `src/app/(admin-panel)/admin/branches` | `src/app/(admin-panel)/admin/branches/page.jsx` |
| `/admin/branches/new` | `src/app/(admin-panel)/admin/branches/new` | `src/app/(admin-panel)/admin/branches/new/page.jsx` |
| `/admin/brands` | `src/app/(admin-panel)/admin/brands` | `src/app/(admin-panel)/admin/brands/page.jsx` |
| `/admin/brands/new` | `src/app/(admin-panel)/admin/brands/new` | `src/app/(admin-panel)/admin/brands/new/page.jsx` |
| `/admin/category` | `src/app/(admin-panel)/admin/category` | `src/app/(admin-panel)/admin/category/page.jsx` |
| `/admin/category/[slug]` | `src/app/(admin-panel)/admin/category/[slug]` | `src/app/(admin-panel)/admin/category/[slug]/page.jsx` |
| `/admin/category/new` | `src/app/(admin-panel)/admin/category/new` | `src/app/(admin-panel)/admin/category/new/page.jsx` |
| `/admin/contacts` | `src/app/(admin-panel)/admin/contacts` | `src/app/(admin-panel)/admin/contacts/page.jsx` |
| `/admin/contacts/reports` | `src/app/(admin-panel)/admin/contacts/reports` | `src/app/(admin-panel)/admin/contacts/reports/page.jsx` |
| `/admin/contacts/requests` | `src/app/(admin-panel)/admin/contacts/requests` | `src/app/(admin-panel)/admin/contacts/requests/page.jsx` |
| `/admin/customers` | `src/app/(admin-panel)/admin/customers` | `src/app/(admin-panel)/admin/customers/page.jsx` |
| `/admin/customers/[id]` | `src/app/(admin-panel)/admin/customers/[id]` | `src/app/(admin-panel)/admin/customers/[id]/page.jsx` |
| `/admin/customers/new` | `src/app/(admin-panel)/admin/customers/new` | `src/app/(admin-panel)/admin/customers/new/page.jsx` |
| `/admin/delivery-zones` | `src/app/(admin-panel)/admin/delivery-zones` | `src/app/(admin-panel)/admin/delivery-zones/page.jsx` |
| `/admin/devices` | `src/app/(admin-panel)/admin/devices` | `src/app/(admin-panel)/admin/devices/page.jsx` |
| `/admin/discounts` | `src/app/(admin-panel)/admin/discounts` | `src/app/(admin-panel)/admin/discounts/page.jsx` |
| `/admin/exchanges` | `src/app/(admin-panel)/admin/exchanges` | `src/app/(admin-panel)/admin/exchanges/page.jsx` |
| `/admin/expenses` | `src/app/(admin-panel)/admin/expenses` | `src/app/(admin-panel)/admin/expenses/page.jsx` |
| `/admin/expenses/management` | `src/app/(admin-panel)/admin/expenses/management` | `src/app/(admin-panel)/admin/expenses/management/page.jsx` |
| `/admin/expenses/new` | `src/app/(admin-panel)/admin/expenses/new` | `src/app/(admin-panel)/admin/expenses/new/page.jsx` |
| `/admin/expenses/salary-payment` | `src/app/(admin-panel)/admin/expenses/salary-payment` | `src/app/(admin-panel)/admin/expenses/salary-payment/page.jsx` |
| `/admin/faqs` | `src/app/(admin-panel)/admin/faqs` | `src/app/(admin-panel)/admin/faqs/page.jsx` |
| `/admin/faqs/[slug]` | `src/app/(admin-panel)/admin/faqs/[slug]` | `src/app/(admin-panel)/admin/faqs/[slug]/page.jsx` |
| `/admin/faqs/new` | `src/app/(admin-panel)/admin/faqs/new` | `src/app/(admin-panel)/admin/faqs/new/page.jsx` |
| `/admin/helps` | `src/app/(admin-panel)/admin/helps` | `src/app/(admin-panel)/admin/helps/page.jsx` |
| `/admin/helps/[slug]` | `src/app/(admin-panel)/admin/helps/[slug]` | `src/app/(admin-panel)/admin/helps/[slug]/page.jsx` |
| `/admin/helps/new` | `src/app/(admin-panel)/admin/helps/new` | `src/app/(admin-panel)/admin/helps/new/page.jsx` |
| `/admin/internal-notice` | `src/app/(admin-panel)/admin/internal-notice` | `src/app/(admin-panel)/admin/internal-notice/page.jsx` |
| `/admin/internal-notice/[id]` | `src/app/(admin-panel)/admin/internal-notice/[id]` | `src/app/(admin-panel)/admin/internal-notice/[id]/page.jsx` |
| `/admin/internal-notice/new` | `src/app/(admin-panel)/admin/internal-notice/new` | `src/app/(admin-panel)/admin/internal-notice/new/page.jsx` |
| `/admin/investments` | `src/app/(admin-panel)/admin/investments` | `src/app/(admin-panel)/admin/investments/page.jsx` |
| `/admin/issues` | `src/app/(admin-panel)/admin/issues` | `src/app/(admin-panel)/admin/issues/page.jsx` |
| `/admin/issues/manager` | `src/app/(admin-panel)/admin/issues/manager` | `src/app/(admin-panel)/admin/issues/manager/page.jsx` |
| `/admin/issues/new` | `src/app/(admin-panel)/admin/issues/new` | `src/app/(admin-panel)/admin/issues/new/page.jsx` |
| `/admin/issues/staff` | `src/app/(admin-panel)/admin/issues/staff` | `src/app/(admin-panel)/admin/issues/staff/page.jsx` |
| `/admin/items` | `src/app/(admin-panel)/admin/items` | `src/app/(admin-panel)/admin/items/page.jsx` |
| `/admin/items/[slug]` | `src/app/(admin-panel)/admin/items/[slug]` | `src/app/(admin-panel)/admin/items/[slug]/page.jsx` |
| `/admin/items/new` | `src/app/(admin-panel)/admin/items/new` | `src/app/(admin-panel)/admin/items/new/page.jsx` |
| `/admin/items/units` | `src/app/(admin-panel)/admin/items/units` | `src/app/(admin-panel)/admin/items/units/page.jsx` |
| `/admin/live-chats` | `src/app/(admin-panel)/admin/live-chats` | `src/app/(admin-panel)/admin/live-chats/page.jsx` |
| `/admin/login-logs` | `src/app/(admin-panel)/admin/login-logs` | `src/app/(admin-panel)/admin/login-logs/page.jsx` |
| `/admin/mails` | `src/app/(admin-panel)/admin/mails` | `src/app/(admin-panel)/admin/mails/page.jsx` |
| `/admin/mails/[id]` | `src/app/(admin-panel)/admin/mails/[id]` | `src/app/(admin-panel)/admin/mails/[id]/page.jsx` |
| `/admin/manager-modules` | `src/app/(admin-panel)/admin/manager-modules` | `src/app/(admin-panel)/admin/manager-modules/page.jsx` |
| `/admin/managers` | `src/app/(admin-panel)/admin/managers` | `src/app/(admin-panel)/admin/managers/page.jsx` |
| `/admin/managers/[id]` | `src/app/(admin-panel)/admin/managers/[id]` | `src/app/(admin-panel)/admin/managers/[id]/page.jsx` |
| `/admin/managers/activity-logs` | `src/app/(admin-panel)/admin/managers/activity-logs` | `src/app/(admin-panel)/admin/managers/activity-logs/page.jsx` |
| `/admin/managers/designations` | `src/app/(admin-panel)/admin/managers/designations` | `src/app/(admin-panel)/admin/managers/designations/page.jsx` |
| `/admin/managers/payroll` | `src/app/(admin-panel)/admin/managers/payroll` | `src/app/(admin-panel)/admin/managers/payroll/page.jsx` |
| `/admin/managers/permissions` | `src/app/(admin-panel)/admin/managers/permissions` | `src/app/(admin-panel)/admin/managers/permissions/page.jsx` |
| `/admin/meta-chats` | `src/app/(admin-panel)/admin/meta-chats` | `src/app/(admin-panel)/admin/meta-chats/page.jsx` |
| `/admin/meta-chats/facebook` | `src/app/(admin-panel)/admin/meta-chats/facebook` | `src/app/(admin-panel)/admin/meta-chats/facebook/page.jsx` |
| `/admin/meta-chats/instagram` | `src/app/(admin-panel)/admin/meta-chats/instagram` | `src/app/(admin-panel)/admin/meta-chats/instagram/page.jsx` |
| `/admin/meta-chats/whatsapp` | `src/app/(admin-panel)/admin/meta-chats/whatsapp` | `src/app/(admin-panel)/admin/meta-chats/whatsapp/page.jsx` |
| `/admin/modules` | `src/app/(admin-panel)/admin/modules` | `src/app/(admin-panel)/admin/modules/page.jsx` |
| `/admin/modules/new` | `src/app/(admin-panel)/admin/modules/new` | `src/app/(admin-panel)/admin/modules/new/page.jsx` |
| `/admin/notes` | `src/app/(admin-panel)/admin/notes` | `src/app/(admin-panel)/admin/notes/page.jsx` |
| `/admin/notes/[id]` | `src/app/(admin-panel)/admin/notes/[id]` | `src/app/(admin-panel)/admin/notes/[id]/page.jsx` |
| `/admin/notes/new` | `src/app/(admin-panel)/admin/notes/new` | `src/app/(admin-panel)/admin/notes/new/page.jsx` |
| `/admin/notices` | `src/app/(admin-panel)/admin/notices` | `src/app/(admin-panel)/admin/notices/page.jsx` |
| `/admin/notices/[id]` | `src/app/(admin-panel)/admin/notices/[id]` | `src/app/(admin-panel)/admin/notices/[id]/page.jsx` |
| `/admin/notices/new` | `src/app/(admin-panel)/admin/notices/new` | `src/app/(admin-panel)/admin/notices/new/page.jsx` |
| `/admin/orders` | `src/app/(admin-panel)/admin/orders` | `src/app/(admin-panel)/admin/orders/page.jsx` |
| `/admin/orders/[id]` | `src/app/(admin-panel)/admin/orders/[id]` | `src/app/(admin-panel)/admin/orders/[id]/page.jsx` |
| `/admin/orders/cancelled` | `src/app/(admin-panel)/admin/orders/cancelled` | `src/app/(admin-panel)/admin/orders/cancelled/page.jsx` |
| `/admin/orders/completed` | `src/app/(admin-panel)/admin/orders/completed` | `src/app/(admin-panel)/admin/orders/completed/page.jsx` |
| `/admin/orders/pending` | `src/app/(admin-panel)/admin/orders/pending` | `src/app/(admin-panel)/admin/orders/pending/page.jsx` |
| `/admin/orders/returned` | `src/app/(admin-panel)/admin/orders/returned` | `src/app/(admin-panel)/admin/orders/returned/page.jsx` |
| `/admin/parcel-sale` | `src/app/(admin-panel)/admin/parcel-sale` | `src/app/(admin-panel)/admin/parcel-sale/page.jsx` |
| `/admin/pathao` | `src/app/(admin-panel)/admin/pathao` | `src/app/(admin-panel)/admin/pathao/page.jsx` |
| `/admin/payments` | `src/app/(admin-panel)/admin/payments` | `src/app/(admin-panel)/admin/payments/page.jsx` |
| `/admin/price-tags` | `src/app/(admin-panel)/admin/price-tags` | `src/app/(admin-panel)/admin/price-tags/page.jsx` |
| `/admin/profile` | `src/app/(admin-panel)/admin/profile` | `src/app/(admin-panel)/admin/profile/page.jsx` |
| `/admin/profile/security` | `src/app/(admin-panel)/admin/profile/security` | `src/app/(admin-panel)/admin/profile/security/page.jsx` |
| `/admin/profit-allocations` | `src/app/(admin-panel)/admin/profit-allocations` | `src/app/(admin-panel)/admin/profit-allocations/page.jsx` |
| `/admin/profits` | `src/app/(admin-panel)/admin/profits` | `src/app/(admin-panel)/admin/profits/page.jsx` |
| `/admin/purchases` | `src/app/(admin-panel)/admin/purchases` | `src/app/(admin-panel)/admin/purchases/page.jsx` |
| `/admin/purchases/[id]` | `src/app/(admin-panel)/admin/purchases/[id]` | `src/app/(admin-panel)/admin/purchases/[id]/page.jsx` |
| `/admin/purchases/new` | `src/app/(admin-panel)/admin/purchases/new` | `src/app/(admin-panel)/admin/purchases/new/page.jsx` |
| `/admin/reports` | `src/app/(admin-panel)/admin/reports` | `src/app/(admin-panel)/admin/reports/page.jsx` |
| `/admin/reports/expenses` | `src/app/(admin-panel)/admin/reports/expenses` | `src/app/(admin-panel)/admin/reports/expenses/page.jsx` |
| `/admin/reports/payments` | `src/app/(admin-panel)/admin/reports/payments` | `src/app/(admin-panel)/admin/reports/payments/page.jsx` |
| `/admin/reports/salaries` | `src/app/(admin-panel)/admin/reports/salaries` | `src/app/(admin-panel)/admin/reports/salaries/page.jsx` |
| `/admin/reports/sales` | `src/app/(admin-panel)/admin/reports/sales` | `src/app/(admin-panel)/admin/reports/sales/page.jsx` |
| `/admin/reports/stocks` | `src/app/(admin-panel)/admin/reports/stocks` | `src/app/(admin-panel)/admin/reports/stocks/page.jsx` |
| `/admin/reports/withdrawals` | `src/app/(admin-panel)/admin/reports/withdrawals` | `src/app/(admin-panel)/admin/reports/withdrawals/page.jsx` |
| `/admin/returns` | `src/app/(admin-panel)/admin/returns` | `src/app/(admin-panel)/admin/returns/page.jsx` |
| `/admin/sale` | `src/app/(admin-panel)/admin/sale` | `src/app/(admin-panel)/admin/sale/page.jsx` |
| `/admin/settings` | `src/app/(admin-panel)/admin/settings` | `src/app/(admin-panel)/admin/settings/page.jsx` |
| `/admin/shares` | `src/app/(admin-panel)/admin/shares` | `src/app/(admin-panel)/admin/shares/page.jsx` |
| `/admin/shares-holders` | `src/app/(admin-panel)/admin/shares-holders` | `src/app/(admin-panel)/admin/shares-holders/page.jsx` |
| `/admin/shares-holders/new` | `src/app/(admin-panel)/admin/shares-holders/new` | `src/app/(admin-panel)/admin/shares-holders/new/page.jsx` |
| `/admin/spam-devices` | `src/app/(admin-panel)/admin/spam-devices` | `src/app/(admin-panel)/admin/spam-devices/page.jsx` |
| `/admin/spam-devices/new` | `src/app/(admin-panel)/admin/spam-devices/new` | `src/app/(admin-panel)/admin/spam-devices/new/page.jsx` |
| `/admin/staff-modules` | `src/app/(admin-panel)/admin/staff-modules` | `src/app/(admin-panel)/admin/staff-modules/page.jsx` |
| `/admin/staffs` | `src/app/(admin-panel)/admin/staffs` | `src/app/(admin-panel)/admin/staffs/page.jsx` |
| `/admin/staffs/[id]` | `src/app/(admin-panel)/admin/staffs/[id]` | `src/app/(admin-panel)/admin/staffs/[id]/page.jsx` |
| `/admin/staffs/activity-logs` | `src/app/(admin-panel)/admin/staffs/activity-logs` | `src/app/(admin-panel)/admin/staffs/activity-logs/page.jsx` |
| `/admin/staffs/designations` | `src/app/(admin-panel)/admin/staffs/designations` | `src/app/(admin-panel)/admin/staffs/designations/page.jsx` |
| `/admin/staffs/payrolls` | `src/app/(admin-panel)/admin/staffs/payrolls` | `src/app/(admin-panel)/admin/staffs/payrolls/page.jsx` |
| `/admin/staffs/permissions` | `src/app/(admin-panel)/admin/staffs/permissions` | `src/app/(admin-panel)/admin/staffs/permissions/page.jsx` |
| `/admin/steadfast` | `src/app/(admin-panel)/admin/steadfast` | `src/app/(admin-panel)/admin/steadfast/page.jsx` |
| `/admin/suppliers` | `src/app/(admin-panel)/admin/suppliers` | `src/app/(admin-panel)/admin/suppliers/page.jsx` |
| `/admin/suppliers/new` | `src/app/(admin-panel)/admin/suppliers/new` | `src/app/(admin-panel)/admin/suppliers/new/page.jsx` |
| `/admin/tickets` | `src/app/(admin-panel)/admin/tickets` | `src/app/(admin-panel)/admin/tickets/page.jsx` |
| `/admin/tickets/new` | `src/app/(admin-panel)/admin/tickets/new` | `src/app/(admin-panel)/admin/tickets/new/page.jsx` |
| `/admin/users` | `src/app/(admin-panel)/admin/users` | `src/app/(admin-panel)/admin/users/page.jsx` |
| `/admin/users/[id]` | `src/app/(admin-panel)/admin/users/[id]` | `src/app/(admin-panel)/admin/users/[id]/page.jsx` |
| `/admin/vouchers` | `src/app/(admin-panel)/admin/vouchers` | `src/app/(admin-panel)/admin/vouchers/page.jsx` |
| `/admin/vouchers/new` | `src/app/(admin-panel)/admin/vouchers/new` | `src/app/(admin-panel)/admin/vouchers/new/page.jsx` |
| `/admin/wallets` | `src/app/(admin-panel)/admin/wallets` | `src/app/(admin-panel)/admin/wallets/page.jsx` |
| `/admin/withdrawals` | `src/app/(admin-panel)/admin/withdrawals` | `src/app/(admin-panel)/admin/withdrawals/page.jsx` |

### Route vs DB Module Differences
- **Static page routes not in `admin_modules` (19):** `/admin/branches/new`, `/admin/brands/new`, `/admin/category/new`, `/admin/customers/new`, `/admin/expenses/new`, `/admin/faqs/new`, `/admin/helps/new`, `/admin/internal-notice/new`, `/admin/issues/new`, `/admin/items/new`, `/admin/modules/new`, `/admin/notes/new`, `/admin/notices/new`, `/admin/purchases/new`, `/admin/shares-holders/new`, `/admin/spam-devices/new`, `/admin/suppliers/new`, `/admin/tickets/new`, `/admin/vouchers/new`

### API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/admin/activity-logs` | `src/app/api/admin/activity-logs/route.js` |
| `/api/admin/admin-modules` | `src/app/api/admin/admin-modules/route.js` |
| `/api/admin/admins/[id]` | `src/app/api/admin/admins/[id]/route.js` |
| `/api/admin/admins/permissions` | `src/app/api/admin/admins/permissions/route.js` |
| `/api/admin/admins/roles` | `src/app/api/admin/admins/roles/route.js` |
| `/api/admin/admins` | `src/app/api/admin/admins/route.js` |
| `/api/admin/alerts` | `src/app/api/admin/alerts/route.js` |
| `/api/admin/applications/[id]` | `src/app/api/admin/applications/[id]/route.js` |
| `/api/admin/applications` | `src/app/api/admin/applications/route.js` |
| `/api/admin/backup` | `src/app/api/admin/backup/route.js` |
| `/api/admin/balances` | `src/app/api/admin/balances/route.js` |
| `/api/admin/branch-balances` | `src/app/api/admin/branch-balances/route.js` |
| `/api/admin/branch-balances/transfer` | `src/app/api/admin/branch-balances/transfer/route.js` |
| `/api/admin/branches/[id]` | `src/app/api/admin/branches/[id]/route.js` |
| `/api/admin/branches` | `src/app/api/admin/branches/route.js` |
| `/api/admin/brands/[id]/image` | `src/app/api/admin/brands/[id]/image/route.js` |
| `/api/admin/brands/[id]` | `src/app/api/admin/brands/[id]/route.js` |
| `/api/admin/brands` | `src/app/api/admin/brands/route.js` |
| `/api/admin/category/[slug]/image` | `src/app/api/admin/category/[slug]/image/route.js` |
| `/api/admin/category/[slug]` | `src/app/api/admin/category/[slug]/route.js` |
| `/api/admin/category` | `src/app/api/admin/category/route.js` |
| `/api/admin/contacts/[id]` | `src/app/api/admin/contacts/[id]/route.js` |
| `/api/admin/contacts/reports` | `src/app/api/admin/contacts/reports/route.js` |
| `/api/admin/contacts/requests` | `src/app/api/admin/contacts/requests/route.js` |
| `/api/admin/contacts` | `src/app/api/admin/contacts/route.js` |
| `/api/admin/customers/[id]` | `src/app/api/admin/customers/[id]/route.js` |
| `/api/admin/customers` | `src/app/api/admin/customers/route.js` |
| `/api/admin/delivery-zones` | `src/app/api/admin/delivery-zones/route.js` |
| `/api/admin/devices` | `src/app/api/admin/devices/route.js` |
| `/api/admin/discounts` | `src/app/api/admin/discounts/route.js` |
| `/api/admin/equity` | `src/app/api/admin/equity/route.js` |
| `/api/admin/exchanges` | `src/app/api/admin/exchanges/route.js` |
| `/api/admin/expenses/item-purchase` | `src/app/api/admin/expenses/item-purchase/route.js` |
| `/api/admin/expenses/management` | `src/app/api/admin/expenses/management/route.js` |
| `/api/admin/expenses` | `src/app/api/admin/expenses/route.js` |
| `/api/admin/expenses/salary-payment` | `src/app/api/admin/expenses/salary-payment/route.js` |
| `/api/admin/faqs/[slug]` | `src/app/api/admin/faqs/[slug]/route.js` |
| `/api/admin/faqs` | `src/app/api/admin/faqs/route.js` |
| `/api/admin/helps/[slug]` | `src/app/api/admin/helps/[slug]/route.js` |
| `/api/admin/helps` | `src/app/api/admin/helps/route.js` |
| `/api/admin/internal-notice/[id]` | `src/app/api/admin/internal-notice/[id]/route.js` |
| `/api/admin/internal-notice` | `src/app/api/admin/internal-notice/route.js` |
| `/api/admin/investments` | `src/app/api/admin/investments/route.js` |
| `/api/admin/issues/manager` | `src/app/api/admin/issues/manager/route.js` |
| `/api/admin/issues` | `src/app/api/admin/issues/route.js` |
| `/api/admin/issues/staff` | `src/app/api/admin/issues/staff/route.js` |
| `/api/admin/items/[slug]/image` | `src/app/api/admin/items/[slug]/image/route.js` |
| `/api/admin/items/[slug]` | `src/app/api/admin/items/[slug]/route.js` |
| `/api/admin/items` | `src/app/api/admin/items/route.js` |
| `/api/admin/items/units` | `src/app/api/admin/items/units/route.js` |
| `/api/admin/live-chats` | `src/app/api/admin/live-chats/route.js` |
| `/api/admin/login-logs` | `src/app/api/admin/login-logs/route.js` |
| `/api/admin/mails/[id]` | `src/app/api/admin/mails/[id]/route.js` |
| `/api/admin/mails` | `src/app/api/admin/mails/route.js` |
| `/api/admin/manager-modules` | `src/app/api/admin/manager-modules/route.js` |
| `/api/admin/managers/[id]` | `src/app/api/admin/managers/[id]/route.js` |
| `/api/admin/managers/activity-logs` | `src/app/api/admin/managers/activity-logs/route.js` |
| `/api/admin/managers/designations` | `src/app/api/admin/managers/designations/route.js` |
| `/api/admin/managers/payroll` | `src/app/api/admin/managers/payroll/route.js` |
| `/api/admin/managers/permissions` | `src/app/api/admin/managers/permissions/route.js` |
| `/api/admin/managers` | `src/app/api/admin/managers/route.js` |
| `/api/admin/meta-chats/facebook` | `src/app/api/admin/meta-chats/facebook/route.js` |
| `/api/admin/meta-chats/instagram` | `src/app/api/admin/meta-chats/instagram/route.js` |
| `/api/admin/meta-chats` | `src/app/api/admin/meta-chats/route.js` |
| `/api/admin/meta-chats/whatsapp` | `src/app/api/admin/meta-chats/whatsapp/route.js` |
| `/api/admin/modules` | `src/app/api/admin/modules/route.js` |
| `/api/admin/notes/[id]` | `src/app/api/admin/notes/[id]/route.js` |
| `/api/admin/notes` | `src/app/api/admin/notes/route.js` |
| `/api/admin/notices/[id]` | `src/app/api/admin/notices/[id]/route.js` |
| `/api/admin/notices` | `src/app/api/admin/notices/route.js` |
| `/api/admin/order-refunds` | `src/app/api/admin/order-refunds/route.js` |
| `/api/admin/orders/[id]` | `src/app/api/admin/orders/[id]/route.js` |
| `/api/admin/orders/cancelled` | `src/app/api/admin/orders/cancelled/route.js` |
| `/api/admin/orders/completed` | `src/app/api/admin/orders/completed/route.js` |
| `/api/admin/orders/pending` | `src/app/api/admin/orders/pending/route.js` |
| `/api/admin/orders/returned` | `src/app/api/admin/orders/returned/route.js` |
| `/api/admin/orders` | `src/app/api/admin/orders/route.js` |
| `/api/admin/parcel-sale` | `src/app/api/admin/parcel-sale/route.js` |
| `/api/admin/pathao/locations` | `src/app/api/admin/pathao/locations/route.js` |
| `/api/admin/pathao` | `src/app/api/admin/pathao/route.js` |
| `/api/admin/payments` | `src/app/api/admin/payments/route.js` |
| `/api/admin/price-tags` | `src/app/api/admin/price-tags/route.js` |
| `/api/admin/profile` | `src/app/api/admin/profile/route.js` |
| `/api/admin/profile/security` | `src/app/api/admin/profile/security/route.js` |
| `/api/admin/profit-allocations` | `src/app/api/admin/profit-allocations/route.js` |
| `/api/admin/profits` | `src/app/api/admin/profits/route.js` |
| `/api/admin/purchases/[id]` | `src/app/api/admin/purchases/[id]/route.js` |
| `/api/admin/purchases` | `src/app/api/admin/purchases/route.js` |
| `/api/admin/reports/expenses` | `src/app/api/admin/reports/expenses/route.js` |
| `/api/admin/reports/payments` | `src/app/api/admin/reports/payments/route.js` |
| `/api/admin/reports` | `src/app/api/admin/reports/route.js` |
| `/api/admin/reports/salaries` | `src/app/api/admin/reports/salaries/route.js` |
| `/api/admin/reports/sales` | `src/app/api/admin/reports/sales/route.js` |
| `/api/admin/reports/stocks` | `src/app/api/admin/reports/stocks/route.js` |
| `/api/admin/reports/withdrawals` | `src/app/api/admin/reports/withdrawals/route.js` |
| `/api/admin/returns` | `src/app/api/admin/returns/route.js` |
| `/api/admin` | `src/app/api/admin/route.js` |
| `/api/admin/sale` | `src/app/api/admin/sale/route.js` |
| `/api/admin/settings` | `src/app/api/admin/settings/route.js` |
| `/api/admin/shares-holders` | `src/app/api/admin/shares-holders/route.js` |
| `/api/admin/shares` | `src/app/api/admin/shares/route.js` |
| `/api/admin/spam-devices` | `src/app/api/admin/spam-devices/route.js` |
| `/api/admin/staff-modules` | `src/app/api/admin/staff-modules/route.js` |
| `/api/admin/staffs/[id]` | `src/app/api/admin/staffs/[id]/route.js` |
| `/api/admin/staffs/activity-logs` | `src/app/api/admin/staffs/activity-logs/route.js` |
| `/api/admin/staffs/designations` | `src/app/api/admin/staffs/designations/route.js` |
| `/api/admin/staffs/payrolls` | `src/app/api/admin/staffs/payrolls/route.js` |
| `/api/admin/staffs/permissions` | `src/app/api/admin/staffs/permissions/route.js` |
| `/api/admin/staffs` | `src/app/api/admin/staffs/route.js` |
| `/api/admin/steadfast` | `src/app/api/admin/steadfast/route.js` |
| `/api/admin/suppliers/[id]` | `src/app/api/admin/suppliers/[id]/route.js` |
| `/api/admin/suppliers` | `src/app/api/admin/suppliers/route.js` |
| `/api/admin/tickets` | `src/app/api/admin/tickets/route.js` |
| `/api/admin/users/[id]` | `src/app/api/admin/users/[id]/route.js` |
| `/api/admin/users` | `src/app/api/admin/users/route.js` |
| `/api/admin/vouchers` | `src/app/api/admin/vouchers/route.js` |
| `/api/admin/wallets` | `src/app/api/admin/wallets/route.js` |
| `/api/admin/withdrawals` | `src/app/api/admin/withdrawals/route.js` |

### Auth Pages
| Route | File |
| :--- | :--- |
| `/admin-auth` | `src/app/(admin-auth)/admin-auth/page.jsx` |
| `/admin-auth/recovery` | `src/app/(admin-auth)/admin-auth/recovery/page.jsx` |
| `/admin-auth/signin` | `src/app/(admin-auth)/admin-auth/signin/page.jsx` |

### Auth API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/admin-auth/recovery` | `src/app/api/admin-auth/recovery/route.js` |
| `/api/admin-auth` | `src/app/api/admin-auth/route.js` |
| `/api/admin-auth/signin` | `src/app/api/admin-auth/signin/route.js` |

### Component Files
- `src/components/admin/Context.jsx`
- `src/components/admin/auth/forms/Recovery.jsx`
- `src/components/admin/auth/forms/Signin.jsx`
- `src/components/admin/panel/bars/Navbar.jsx`
- `src/components/admin/panel/bars/Sidebar.jsx`
- `src/components/admin/panel/forms/Branch.jsx`
- `src/components/admin/panel/forms/Brands.jsx`
- `src/components/admin/panel/forms/Category.jsx`
- `src/components/admin/panel/forms/Customers.jsx`
- `src/components/admin/panel/forms/Expenses.jsx`
- `src/components/admin/panel/forms/Faqs.jsx`
- `src/components/admin/panel/forms/Helps.jsx`
- `src/components/admin/panel/forms/InternalNotice.jsx`
- `src/components/admin/panel/forms/Issues.jsx`
- `src/components/admin/panel/forms/Items.jsx`
- `src/components/admin/panel/forms/Module.jsx`
- `src/components/admin/panel/forms/Notes.jsx`
- `src/components/admin/panel/forms/Notices.jsx`
- `src/components/admin/panel/forms/SharesHolders.jsx`
- `src/components/admin/panel/forms/SpamDevices.jsx`
- `src/components/admin/panel/forms/Suppliers.jsx`
- `src/components/admin/panel/forms/Tickets.jsx`
- `src/components/admin/panel/forms/Vouchers.jsx`
- `src/components/admin/panel/pages/ParcelSaleClient.jsx`

## 2. Manager Panel

- **App folder:** `src/app/(manager-panel)/manager`
- **API folder:** `src/app/api/manager`
- **Components folder:** `src/components/manager`
- **Registered DB modules (`manager_modules`):** 58 total (57 active, 1 inactive)
- **Page routes:** 72 | **Subfolders:** 71 | **API routes:** 78 | **Component files:** 11

### Registered Modules (`manager_modules`)

#### Overview
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 1 | `mgr_dashboard` | Dashboard | `/manager` | Active |

#### Sales
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 10 | `mgr_parcel_sale` | Parcel Sale | `/manager/parcel-sale` | Active |
| 10 | `mgr_sale` | POS Sale | `/manager/sale` | Active |
| 11 | `mgr_orders` | All Orders | `/manager/orders` | Active |
| 12 | `mgr_orders_pending` | Pending Orders | `/manager/orders/pending` | Active |
| 13 | `mgr_orders_completed` | Completed Orders | `/manager/orders/completed` | Active |
| 14 | `mgr_orders_cancelled` | Cancelled Orders | `/manager/orders/cancelled` | Active |
| 15 | `mgr_orders_returned` | Returned Orders | `/manager/orders/returned` | Active |
| 16 | `mgr_pathao` | Pathao Orders | `/manager/pathao` | Active |
| 16 | `mgr_payments` | Payments | `/manager/payments` | Active |
| 16 | `mgr_returns` | Returns | `/manager/returns` | Active |
| 17 | `mgr_exchanges` | Exchanges | `/manager/exchanges` | Active |
| 17 | `mgr_steadfast` | Steadfast Orders | `/manager/steadfast` | Active |
| 17 | `mgr_vouchers` | Vouchers | `/manager/vouchers` | Active |

#### Customers
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 20 | `mgr_customers` | Customers | `/manager/customers` | Active |
| 21 | `mgr_users` | Users | `/manager/users` | Active |

#### Products
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 30 | `mgr_items` | Items | `/manager/items` | Active |
| 31 | `mgr_category` | Categories | `/manager/category` | Active |
| 32 | `mgr_brands` | Brands | `/manager/brands` | Active |
| 33 | `mgr_discounts` | Discounts | `/manager/discounts` | Active |
| 34 | `mgr_price_tags` | Price Tags | `/manager/price-tags` | Active |

#### Purchases & Supply
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 40 | `mgr_purchases` | Purchases | `/manager/purchases` | Active |
| 41 | `mgr_suppliers` | Suppliers | `/manager/suppliers` | Active |

#### Finance
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 50 | `mgr_expenses` | Expenses | `/manager/expenses` | Active |
| 51 | `mgr_expenses_management` | Expense Management | `/manager/expenses/management` | Active |
| 52 | `mgr_expenses_salary` | Salary Payment | `/manager/expenses/salary-payment` | Active |

#### Support
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 60 | `mgr_tickets` | Tickets | `/manager/tickets` | Active |
| 61 | `mgr_live_chats` | Live Chats | `/manager/live-chats` | Active |
| 62 | `mgr_contacts` | Contacts | `/manager/contacts` | Active |
| 63 | `mgr_contacts_requests` | Contact Requests | `/manager/contacts/requests` | Active |
| 64 | `mgr_contacts_reports` | Contact Reports | `/manager/contacts/reports` | Active |
| 65 | `mgr_issues` | Issues | `/manager/issues` | Active |
| 66 | `mgr_issues_manager` | Manager Issues | `/manager/issues/manager` | Active |
| 67 | `mgr_issues_staff` | Staff Issues | `/manager/issues/staff` | Active |
| 72 | `mgr_meta_chats` | Meta Chats | `/manager/meta-chats` | Inactive |

#### Social Chats
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 70 | `mgr_meta_facebook` | Facebook Chats | `/manager/meta-chats/facebook` | Active |
| 71 | `mgr_meta_instagram` | Instagram Chats | `/manager/meta-chats/instagram` | Active |
| 72 | `mgr_meta_whatsapp` | WhatsApp Chats | `/manager/meta-chats/whatsapp` | Active |

#### Communication
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 80 | `mgr_notices` | Notices | `/manager/notices` | Active |
| 81 | `mgr_internal_notice` | Internal Notice | `/manager/internal-notice` | Active |
| 82 | `mgr_mails` | Mails | `/manager/mails` | Active |
| 83 | `mgr_notes` | Notes | `/manager/notes` | Active |

#### Team
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 90 | `mgr_staffs` | Staffs | `/manager/staffs` | Active |
| 91 | `mgr_staffs_designations` | Staff Designations | `/manager/staffs/designations` | Active |
| 92 | `mgr_staffs_payrolls` | Staff Payrolls | `/manager/staffs/payrolls` | Active |
| 93 | `mgr_staffs_permissions` | Staff Permissions | `/manager/staffs/permissions` | Active |
| 94 | `mgr_staffs_logs` | Staff Activity Logs | `/manager/staffs/activity-logs` | Active |

#### Account & Security
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 93 | `mgr_profile` | Profile | `/manager/profile` | Active |

#### Reports
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 100 | `mgr_reports` | All Reports | `/manager/reports` | Active |
| 101 | `mgr_reports_sales` | Sales Report | `/manager/reports/sales` | Active |
| 102 | `mgr_reports_expenses` | Expenses Report | `/manager/reports/expenses` | Active |
| 103 | `mgr_reports_payments` | Payments Report | `/manager/reports/payments` | Active |
| 104 | `mgr_reports_stocks` | Stocks Report | `/manager/reports/stocks` | Active |

#### Security
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 110 | `mgr_login_logs` | Login Logs | `/manager/login-logs` | Active |
| 111 | `mgr_devices` | Devices | `/manager/devices` | Active |
| 112 | `mgr_spam_devices` | Spam Devices | `/manager/spam-devices` | Active |

#### Account
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 120 | `mgr_profile_salary` | My Salary | `/manager/profile/salary` | Active |
| 121 | `mgr_profile_security` | Security | `/manager/profile/security` | Active |

### Page Folders & Routes
| Route | Folder | Page File |
| :--- | :--- | :--- |
| `/manager` | `src/app/(manager-panel)/manager` | `src/app/(manager-panel)/manager/page.jsx` |
| `/manager/brands` | `src/app/(manager-panel)/manager/brands` | `src/app/(manager-panel)/manager/brands/page.jsx` |
| `/manager/category` | `src/app/(manager-panel)/manager/category` | `src/app/(manager-panel)/manager/category/page.jsx` |
| `/manager/category/[slug]` | `src/app/(manager-panel)/manager/category/[slug]` | `src/app/(manager-panel)/manager/category/[slug]/page.jsx` |
| `/manager/contacts` | `src/app/(manager-panel)/manager/contacts` | `src/app/(manager-panel)/manager/contacts/page.jsx` |
| `/manager/contacts/reports` | `src/app/(manager-panel)/manager/contacts/reports` | `src/app/(manager-panel)/manager/contacts/reports/page.jsx` |
| `/manager/contacts/requests` | `src/app/(manager-panel)/manager/contacts/requests` | `src/app/(manager-panel)/manager/contacts/requests/page.jsx` |
| `/manager/customers` | `src/app/(manager-panel)/manager/customers` | `src/app/(manager-panel)/manager/customers/page.jsx` |
| `/manager/customers/[id]` | `src/app/(manager-panel)/manager/customers/[id]` | `src/app/(manager-panel)/manager/customers/[id]/page.jsx` |
| `/manager/customers/new` | `src/app/(manager-panel)/manager/customers/new` | `src/app/(manager-panel)/manager/customers/new/page.jsx` |
| `/manager/devices` | `src/app/(manager-panel)/manager/devices` | `src/app/(manager-panel)/manager/devices/page.jsx` |
| `/manager/discounts` | `src/app/(manager-panel)/manager/discounts` | `src/app/(manager-panel)/manager/discounts/page.jsx` |
| `/manager/exchanges` | `src/app/(manager-panel)/manager/exchanges` | `src/app/(manager-panel)/manager/exchanges/page.jsx` |
| `/manager/expenses` | `src/app/(manager-panel)/manager/expenses` | `src/app/(manager-panel)/manager/expenses/page.jsx` |
| `/manager/expenses/management` | `src/app/(manager-panel)/manager/expenses/management` | `src/app/(manager-panel)/manager/expenses/management/page.jsx` |
| `/manager/expenses/new` | `src/app/(manager-panel)/manager/expenses/new` | `src/app/(manager-panel)/manager/expenses/new/page.jsx` |
| `/manager/expenses/salary-payment` | `src/app/(manager-panel)/manager/expenses/salary-payment` | `src/app/(manager-panel)/manager/expenses/salary-payment/page.jsx` |
| `/manager/internal-notice` | `src/app/(manager-panel)/manager/internal-notice` | `src/app/(manager-panel)/manager/internal-notice/page.jsx` |
| `/manager/internal-notice/[id]` | `src/app/(manager-panel)/manager/internal-notice/[id]` | `src/app/(manager-panel)/manager/internal-notice/[id]/page.jsx` |
| `/manager/issues` | `src/app/(manager-panel)/manager/issues` | `src/app/(manager-panel)/manager/issues/page.jsx` |
| `/manager/issues/manager` | `src/app/(manager-panel)/manager/issues/manager` | `src/app/(manager-panel)/manager/issues/manager/page.jsx` |
| `/manager/issues/staff` | `src/app/(manager-panel)/manager/issues/staff` | `src/app/(manager-panel)/manager/issues/staff/page.jsx` |
| `/manager/items` | `src/app/(manager-panel)/manager/items` | `src/app/(manager-panel)/manager/items/page.jsx` |
| `/manager/items/[slug]` | `src/app/(manager-panel)/manager/items/[slug]` | `src/app/(manager-panel)/manager/items/[slug]/page.jsx` |
| `/manager/live-chats` | `src/app/(manager-panel)/manager/live-chats` | `src/app/(manager-panel)/manager/live-chats/page.jsx` |
| `/manager/login-logs` | `src/app/(manager-panel)/manager/login-logs` | `src/app/(manager-panel)/manager/login-logs/page.jsx` |
| `/manager/mails` | `src/app/(manager-panel)/manager/mails` | `src/app/(manager-panel)/manager/mails/page.jsx` |
| `/manager/mails/[id]` | `src/app/(manager-panel)/manager/mails/[id]` | `src/app/(manager-panel)/manager/mails/[id]/page.jsx` |
| `/manager/meta-chats` | `src/app/(manager-panel)/manager/meta-chats` | `src/app/(manager-panel)/manager/meta-chats/page.jsx` |
| `/manager/meta-chats/facebook` | `src/app/(manager-panel)/manager/meta-chats/facebook` | `src/app/(manager-panel)/manager/meta-chats/facebook/page.jsx` |
| `/manager/meta-chats/instagram` | `src/app/(manager-panel)/manager/meta-chats/instagram` | `src/app/(manager-panel)/manager/meta-chats/instagram/page.jsx` |
| `/manager/meta-chats/whatsapp` | `src/app/(manager-panel)/manager/meta-chats/whatsapp` | `src/app/(manager-panel)/manager/meta-chats/whatsapp/page.jsx` |
| `/manager/notes` | `src/app/(manager-panel)/manager/notes` | `src/app/(manager-panel)/manager/notes/page.jsx` |
| `/manager/notes/[id]` | `src/app/(manager-panel)/manager/notes/[id]` | `src/app/(manager-panel)/manager/notes/[id]/page.jsx` |
| `/manager/notes/new` | `src/app/(manager-panel)/manager/notes/new` | `src/app/(manager-panel)/manager/notes/new/page.jsx` |
| `/manager/notices` | `src/app/(manager-panel)/manager/notices` | `src/app/(manager-panel)/manager/notices/page.jsx` |
| `/manager/notices/[id]` | `src/app/(manager-panel)/manager/notices/[id]` | `src/app/(manager-panel)/manager/notices/[id]/page.jsx` |
| `/manager/orders` | `src/app/(manager-panel)/manager/orders` | `src/app/(manager-panel)/manager/orders/page.jsx` |
| `/manager/orders/[id]` | `src/app/(manager-panel)/manager/orders/[id]` | `src/app/(manager-panel)/manager/orders/[id]/page.jsx` |
| `/manager/orders/cancelled` | `src/app/(manager-panel)/manager/orders/cancelled` | `src/app/(manager-panel)/manager/orders/cancelled/page.jsx` |
| `/manager/orders/completed` | `src/app/(manager-panel)/manager/orders/completed` | `src/app/(manager-panel)/manager/orders/completed/page.jsx` |
| `/manager/orders/pending` | `src/app/(manager-panel)/manager/orders/pending` | `src/app/(manager-panel)/manager/orders/pending/page.jsx` |
| `/manager/orders/returned` | `src/app/(manager-panel)/manager/orders/returned` | `src/app/(manager-panel)/manager/orders/returned/page.jsx` |
| `/manager/parcel-sale` | `src/app/(manager-panel)/manager/parcel-sale` | `src/app/(manager-panel)/manager/parcel-sale/page.jsx` |
| `/manager/pathao` | `src/app/(manager-panel)/manager/pathao` | `src/app/(manager-panel)/manager/pathao/page.jsx` |
| `/manager/payments` | `src/app/(manager-panel)/manager/payments` | `src/app/(manager-panel)/manager/payments/page.jsx` |
| `/manager/price-tags` | `src/app/(manager-panel)/manager/price-tags` | `src/app/(manager-panel)/manager/price-tags/page.jsx` |
| `/manager/profile` | `src/app/(manager-panel)/manager/profile` | `src/app/(manager-panel)/manager/profile/page.jsx` |
| `/manager/profile/salary` | `src/app/(manager-panel)/manager/profile/salary` | `src/app/(manager-panel)/manager/profile/salary/page.jsx` |
| `/manager/profile/security` | `src/app/(manager-panel)/manager/profile/security` | `src/app/(manager-panel)/manager/profile/security/page.jsx` |
| `/manager/purchases` | `src/app/(manager-panel)/manager/purchases` | `src/app/(manager-panel)/manager/purchases/page.jsx` |
| `/manager/reports` | `src/app/(manager-panel)/manager/reports` | `src/app/(manager-panel)/manager/reports/page.jsx` |
| `/manager/reports/expenses` | `src/app/(manager-panel)/manager/reports/expenses` | `src/app/(manager-panel)/manager/reports/expenses/page.jsx` |
| `/manager/reports/payments` | `src/app/(manager-panel)/manager/reports/payments` | `src/app/(manager-panel)/manager/reports/payments/page.jsx` |
| `/manager/reports/sales` | `src/app/(manager-panel)/manager/reports/sales` | `src/app/(manager-panel)/manager/reports/sales/page.jsx` |
| `/manager/reports/stocks` | `src/app/(manager-panel)/manager/reports/stocks` | `src/app/(manager-panel)/manager/reports/stocks/page.jsx` |
| `/manager/returns` | `src/app/(manager-panel)/manager/returns` | `src/app/(manager-panel)/manager/returns/page.jsx` |
| `/manager/sale` | `src/app/(manager-panel)/manager/sale` | `src/app/(manager-panel)/manager/sale/page.jsx` |
| `/manager/spam-devices` | `src/app/(manager-panel)/manager/spam-devices` | `src/app/(manager-panel)/manager/spam-devices/page.jsx` |
| `/manager/staffs` | `src/app/(manager-panel)/manager/staffs` | `src/app/(manager-panel)/manager/staffs/page.jsx` |
| `/manager/staffs/[id]` | `src/app/(manager-panel)/manager/staffs/[id]` | `src/app/(manager-panel)/manager/staffs/[id]/page.jsx` |
| `/manager/staffs/activity-logs` | `src/app/(manager-panel)/manager/staffs/activity-logs` | `src/app/(manager-panel)/manager/staffs/activity-logs/page.jsx` |
| `/manager/staffs/designations` | `src/app/(manager-panel)/manager/staffs/designations` | `src/app/(manager-panel)/manager/staffs/designations/page.jsx` |
| `/manager/staffs/payrolls` | `src/app/(manager-panel)/manager/staffs/payrolls` | `src/app/(manager-panel)/manager/staffs/payrolls/page.jsx` |
| `/manager/staffs/permissions` | `src/app/(manager-panel)/manager/staffs/permissions` | `src/app/(manager-panel)/manager/staffs/permissions/page.jsx` |
| `/manager/steadfast` | `src/app/(manager-panel)/manager/steadfast` | `src/app/(manager-panel)/manager/steadfast/page.jsx` |
| `/manager/suppliers` | `src/app/(manager-panel)/manager/suppliers` | `src/app/(manager-panel)/manager/suppliers/page.jsx` |
| `/manager/tickets` | `src/app/(manager-panel)/manager/tickets` | `src/app/(manager-panel)/manager/tickets/page.jsx` |
| `/manager/tickets/new` | `src/app/(manager-panel)/manager/tickets/new` | `src/app/(manager-panel)/manager/tickets/new/page.jsx` |
| `/manager/users` | `src/app/(manager-panel)/manager/users` | `src/app/(manager-panel)/manager/users/page.jsx` |
| `/manager/users/[id]` | `src/app/(manager-panel)/manager/users/[id]` | `src/app/(manager-panel)/manager/users/[id]/page.jsx` |
| `/manager/vouchers` | `src/app/(manager-panel)/manager/vouchers` | `src/app/(manager-panel)/manager/vouchers/page.jsx` |

### Route vs DB Module Differences
- **Static page routes not in `manager_modules` (4):** `/manager/customers/new`, `/manager/expenses/new`, `/manager/notes/new`, `/manager/tickets/new`

### API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/manager/brands/[id]/image` | `src/app/api/manager/brands/[id]/image/route.js` |
| `/api/manager/brands/[id]` | `src/app/api/manager/brands/[id]/route.js` |
| `/api/manager/brands` | `src/app/api/manager/brands/route.js` |
| `/api/manager/category/[slug]/image` | `src/app/api/manager/category/[slug]/image/route.js` |
| `/api/manager/category/[slug]` | `src/app/api/manager/category/[slug]/route.js` |
| `/api/manager/category` | `src/app/api/manager/category/route.js` |
| `/api/manager/contacts/reports` | `src/app/api/manager/contacts/reports/route.js` |
| `/api/manager/contacts/requests` | `src/app/api/manager/contacts/requests/route.js` |
| `/api/manager/contacts` | `src/app/api/manager/contacts/route.js` |
| `/api/manager/customers/[id]` | `src/app/api/manager/customers/[id]/route.js` |
| `/api/manager/customers` | `src/app/api/manager/customers/route.js` |
| `/api/manager/devices` | `src/app/api/manager/devices/route.js` |
| `/api/manager/discounts` | `src/app/api/manager/discounts/route.js` |
| `/api/manager/exchanges` | `src/app/api/manager/exchanges/route.js` |
| `/api/manager/expenses/item-purchase` | `src/app/api/manager/expenses/item-purchase/route.js` |
| `/api/manager/expenses/management` | `src/app/api/manager/expenses/management/route.js` |
| `/api/manager/expenses` | `src/app/api/manager/expenses/route.js` |
| `/api/manager/expenses/salary-payment` | `src/app/api/manager/expenses/salary-payment/route.js` |
| `/api/manager/internal-notice/[id]` | `src/app/api/manager/internal-notice/[id]/route.js` |
| `/api/manager/internal-notice` | `src/app/api/manager/internal-notice/route.js` |
| `/api/manager/issues/manager` | `src/app/api/manager/issues/manager/route.js` |
| `/api/manager/issues` | `src/app/api/manager/issues/route.js` |
| `/api/manager/issues/staff` | `src/app/api/manager/issues/staff/route.js` |
| `/api/manager/items/[slug]/image` | `src/app/api/manager/items/[slug]/image/route.js` |
| `/api/manager/items/[slug]` | `src/app/api/manager/items/[slug]/route.js` |
| `/api/manager/items` | `src/app/api/manager/items/route.js` |
| `/api/manager/live-chats/[id]` | `src/app/api/manager/live-chats/[id]/route.js` |
| `/api/manager/live-chats` | `src/app/api/manager/live-chats/route.js` |
| `/api/manager/login-logs` | `src/app/api/manager/login-logs/route.js` |
| `/api/manager/mails/[id]` | `src/app/api/manager/mails/[id]/route.js` |
| `/api/manager/mails` | `src/app/api/manager/mails/route.js` |
| `/api/manager/meta-chats/facebook` | `src/app/api/manager/meta-chats/facebook/route.js` |
| `/api/manager/meta-chats/instagram` | `src/app/api/manager/meta-chats/instagram/route.js` |
| `/api/manager/meta-chats` | `src/app/api/manager/meta-chats/route.js` |
| `/api/manager/meta-chats/whatsapp` | `src/app/api/manager/meta-chats/whatsapp/route.js` |
| `/api/manager/notes/[id]` | `src/app/api/manager/notes/[id]/route.js` |
| `/api/manager/notes` | `src/app/api/manager/notes/route.js` |
| `/api/manager/notices/[id]` | `src/app/api/manager/notices/[id]/route.js` |
| `/api/manager/notices` | `src/app/api/manager/notices/route.js` |
| `/api/manager/orders/[id]` | `src/app/api/manager/orders/[id]/route.js` |
| `/api/manager/orders/cancelled` | `src/app/api/manager/orders/cancelled/route.js` |
| `/api/manager/orders/completed` | `src/app/api/manager/orders/completed/route.js` |
| `/api/manager/orders/pending` | `src/app/api/manager/orders/pending/route.js` |
| `/api/manager/orders/returned` | `src/app/api/manager/orders/returned/route.js` |
| `/api/manager/orders` | `src/app/api/manager/orders/route.js` |
| `/api/manager/parcel-sale` | `src/app/api/manager/parcel-sale/route.js` |
| `/api/manager/pathao/locations` | `src/app/api/manager/pathao/locations/route.js` |
| `/api/manager/pathao` | `src/app/api/manager/pathao/route.js` |
| `/api/manager/payments` | `src/app/api/manager/payments/route.js` |
| `/api/manager/price-tags` | `src/app/api/manager/price-tags/route.js` |
| `/api/manager/profile` | `src/app/api/manager/profile/route.js` |
| `/api/manager/profile/salary` | `src/app/api/manager/profile/salary/route.js` |
| `/api/manager/profile/security` | `src/app/api/manager/profile/security/route.js` |
| `/api/manager/purchases/[id]` | `src/app/api/manager/purchases/[id]/route.js` |
| `/api/manager/purchases` | `src/app/api/manager/purchases/route.js` |
| `/api/manager/reports/expenses` | `src/app/api/manager/reports/expenses/route.js` |
| `/api/manager/reports/payments` | `src/app/api/manager/reports/payments/route.js` |
| `/api/manager/reports` | `src/app/api/manager/reports/route.js` |
| `/api/manager/reports/sales` | `src/app/api/manager/reports/sales/route.js` |
| `/api/manager/reports/stocks` | `src/app/api/manager/reports/stocks/route.js` |
| `/api/manager/returns` | `src/app/api/manager/returns/route.js` |
| `/api/manager` | `src/app/api/manager/route.js` |
| `/api/manager/sale` | `src/app/api/manager/sale/route.js` |
| `/api/manager/spam-devices` | `src/app/api/manager/spam-devices/route.js` |
| `/api/manager/staffs/[id]` | `src/app/api/manager/staffs/[id]/route.js` |
| `/api/manager/staffs/activity-logs` | `src/app/api/manager/staffs/activity-logs/route.js` |
| `/api/manager/staffs/designations` | `src/app/api/manager/staffs/designations/route.js` |
| `/api/manager/staffs/payrolls` | `src/app/api/manager/staffs/payrolls/route.js` |
| `/api/manager/staffs/permissions` | `src/app/api/manager/staffs/permissions/route.js` |
| `/api/manager/staffs` | `src/app/api/manager/staffs/route.js` |
| `/api/manager/steadfast` | `src/app/api/manager/steadfast/route.js` |
| `/api/manager/suppliers/[id]` | `src/app/api/manager/suppliers/[id]/route.js` |
| `/api/manager/suppliers` | `src/app/api/manager/suppliers/route.js` |
| `/api/manager/tickets/[id]` | `src/app/api/manager/tickets/[id]/route.js` |
| `/api/manager/tickets` | `src/app/api/manager/tickets/route.js` |
| `/api/manager/users/[id]` | `src/app/api/manager/users/[id]/route.js` |
| `/api/manager/users` | `src/app/api/manager/users/route.js` |
| `/api/manager/vouchers` | `src/app/api/manager/vouchers/route.js` |

### Auth API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/manager-auth/recovery` | `src/app/api/manager-auth/recovery/route.js` |
| `/api/manager-auth` | `src/app/api/manager-auth/route.js` |
| `/api/manager-auth/signin` | `src/app/api/manager-auth/signin/route.js` |
| `/api/manager-auth/verify/[token]` | `src/app/api/manager-auth/verify/[token]/route.js` |

### Component Files
- `src/components/manager/Context.jsx`
- `src/components/manager/auth/forms/Recovery.jsx`
- `src/components/manager/auth/forms/Signin.jsx`
- `src/components/manager/panel/bars/Navbar.jsx`
- `src/components/manager/panel/bars/Sidebar.jsx`
- `src/components/manager/panel/forms/Branch.jsx`
- `src/components/manager/panel/forms/Customers.jsx`
- `src/components/manager/panel/forms/Expenses.jsx`
- `src/components/manager/panel/forms/Notes.jsx`
- `src/components/manager/panel/forms/Tickets.jsx`
- `src/components/manager/panel/pages/ParcelSaleClient.jsx`

## 3. Staff Panel

- **App folder:** `src/app/(staff-panel)/staff`
- **API folder:** `src/app/api/staff`
- **Components folder:** `src/components/staff`
- **Registered DB modules (`staff_modules`):** 52 total (50 active, 2 inactive)
- **Page routes:** 65 | **Subfolders:** 64 | **API routes:** 71 | **Component files:** 9

### Registered Modules (`staff_modules`)

#### Overview
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 1 | `stf_dashboard` | Dashboard | `/staff` | Active |

#### Sales
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 10 | `stf_parcel_sale` | Parcel Sale | `/staff/parcel-sale` | Active |
| 10 | `stf_sale` | POS Sale | `/staff/sale` | Active |
| 11 | `stf_orders` | All Orders | `/staff/orders` | Active |
| 12 | `stf_orders_pending` | Pending Orders | `/staff/orders/pending` | Active |
| 13 | `stf_orders_completed` | Completed Orders | `/staff/orders/completed` | Active |
| 14 | `stf_orders_cancelled` | Cancelled Orders | `/staff/orders/cancelled` | Active |
| 15 | `stf_orders_returned` | Returned Orders | `/staff/orders/returned` | Active |
| 16 | `stf_pathao` | Pathao Orders | `/staff/pathao` | Active |
| 16 | `stf_payments` | Payments | `/staff/payments` | Active |
| 16 | `stf_returns` | Returns | `/staff/returns` | Active |
| 17 | `stf_exchanges` | Exchanges | `/staff/exchanges` | Active |
| 17 | `stf_steadfast` | Steadfast Orders | `/staff/steadfast` | Active |
| 17 | `stf_vouchers` | Vouchers | `/staff/vouchers` | Active |

#### Customers
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 20 | `stf_customers` | Customers | `/staff/customers` | Active |
| 21 | `stf_users` | Users | `/staff/users` | Active |

#### Products
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 30 | `stf_items` | Items | `/staff/items` | Active |
| 31 | `stf_category` | Categories | `/staff/category` | Active |
| 32 | `stf_brands` | Brands | `/staff/brands` | Active |
| 33 | `stf_price_tags` | Price Tags | `/staff/price-tags` | Active |

#### Purchases & Supply
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 40 | `stf_purchases` | Purchases | `/staff/purchases` | Active |
| 41 | `stf_suppliers` | Suppliers | `/staff/suppliers` | Active |

#### Finance
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 45 | `stf_expenses` | Expenses | `/staff/expenses` | Inactive |

#### Support
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 50 | `stf_tickets` | Tickets | `/staff/tickets` | Active |
| 51 | `stf_live_chats` | Live Chats | `/staff/live-chats` | Active |
| 52 | `stf_contacts` | Contacts | `/staff/contacts` | Active |
| 52 | `stf_meta_chats` | Meta Chats | `/staff/meta-chats` | Inactive |
| 53 | `stf_contacts_requests` | Contact Requests | `/staff/contacts/requests` | Active |
| 54 | `stf_contacts_reports` | Contact Reports | `/staff/contacts/reports` | Active |
| 55 | `stf_issues` | Issues | `/staff/issues` | Active |

#### Social Chats
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 60 | `stf_meta_facebook` | Facebook Chats | `/staff/meta-chats/facebook` | Active |
| 61 | `stf_meta_instagram` | Instagram Chats | `/staff/meta-chats/instagram` | Active |
| 62 | `stf_meta_whatsapp` | WhatsApp Chats | `/staff/meta-chats/whatsapp` | Active |

#### Communication
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 70 | `stf_notices` | Notices | `/staff/notices` | Active |
| 71 | `stf_internal_notice` | Internal Notice | `/staff/internal-notice` | Active |
| 72 | `stf_mails` | Mails | `/staff/mails` | Active |
| 73 | `stf_notes` | Notes | `/staff/notes` | Active |

#### Account & Security
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 73 | `stf_profile` | Profile | `/staff/profile` | Active |

#### Team
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 80 | `stf_staffs` | Staffs | `/staff/staffs` | Active |
| 81 | `stf_staffs_designations` | Staff Designations | `/staff/staffs/designations` | Active |
| 82 | `stf_staffs_payrolls` | Staff Payrolls | `/staff/staffs/payrolls` | Active |
| 83 | `stf_staffs_permissions` | Staff Permissions | `/staff/staffs/permissions` | Active |
| 84 | `stf_staffs_logs` | Staff Activity Logs | `/staff/staffs/activity-logs` | Active |

#### Security
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 90 | `stf_login_logs` | Login Logs | `/staff/login-logs` | Active |
| 91 | `stf_devices` | Devices | `/staff/devices` | Active |
| 92 | `stf_spam_devices` | Spam Devices | `/staff/spam-devices` | Active |

#### Reports
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 100 | `stf_reports` | All Reports | `/staff/reports` | Active |
| 101 | `stf_reports_sales` | Sales Report | `/staff/reports/sales` | Active |
| 102 | `stf_reports_expenses` | Expenses Report | `/staff/reports/expenses` | Active |
| 103 | `stf_reports_payments` | Payments Report | `/staff/reports/payments` | Active |
| 104 | `stf_reports_stocks` | Stocks Report | `/staff/reports/stocks` | Active |

#### Account
| Order | Code | Name | Route | Status |
| ---: | :--- | :--- | :--- | :--- |
| 110 | `stf_profile_security` | Security | `/staff/profile/security` | Active |

### Page Folders & Routes
| Route | Folder | Page File |
| :--- | :--- | :--- |
| `/staff` | `src/app/(staff-panel)/staff` | `src/app/(staff-panel)/staff/page.jsx` |
| `/staff/brands` | `src/app/(staff-panel)/staff/brands` | `src/app/(staff-panel)/staff/brands/page.jsx` |
| `/staff/category` | `src/app/(staff-panel)/staff/category` | `src/app/(staff-panel)/staff/category/page.jsx` |
| `/staff/category/[slug]` | `src/app/(staff-panel)/staff/category/[slug]` | `src/app/(staff-panel)/staff/category/[slug]/page.jsx` |
| `/staff/contacts` | `src/app/(staff-panel)/staff/contacts` | `src/app/(staff-panel)/staff/contacts/page.jsx` |
| `/staff/contacts/reports` | `src/app/(staff-panel)/staff/contacts/reports` | `src/app/(staff-panel)/staff/contacts/reports/page.jsx` |
| `/staff/contacts/requests` | `src/app/(staff-panel)/staff/contacts/requests` | `src/app/(staff-panel)/staff/contacts/requests/page.jsx` |
| `/staff/customers` | `src/app/(staff-panel)/staff/customers` | `src/app/(staff-panel)/staff/customers/page.jsx` |
| `/staff/customers/[id]` | `src/app/(staff-panel)/staff/customers/[id]` | `src/app/(staff-panel)/staff/customers/[id]/page.jsx` |
| `/staff/customers/new` | `src/app/(staff-panel)/staff/customers/new` | `src/app/(staff-panel)/staff/customers/new/page.jsx` |
| `/staff/devices` | `src/app/(staff-panel)/staff/devices` | `src/app/(staff-panel)/staff/devices/page.jsx` |
| `/staff/exchanges` | `src/app/(staff-panel)/staff/exchanges` | `src/app/(staff-panel)/staff/exchanges/page.jsx` |
| `/staff/expenses` | `src/app/(staff-panel)/staff/expenses` | `src/app/(staff-panel)/staff/expenses/page.jsx` |
| `/staff/internal-notice` | `src/app/(staff-panel)/staff/internal-notice` | `src/app/(staff-panel)/staff/internal-notice/page.jsx` |
| `/staff/internal-notice/[id]` | `src/app/(staff-panel)/staff/internal-notice/[id]` | `src/app/(staff-panel)/staff/internal-notice/[id]/page.jsx` |
| `/staff/issues` | `src/app/(staff-panel)/staff/issues` | `src/app/(staff-panel)/staff/issues/page.jsx` |
| `/staff/items` | `src/app/(staff-panel)/staff/items` | `src/app/(staff-panel)/staff/items/page.jsx` |
| `/staff/items/[slug]` | `src/app/(staff-panel)/staff/items/[slug]` | `src/app/(staff-panel)/staff/items/[slug]/page.jsx` |
| `/staff/live-chats` | `src/app/(staff-panel)/staff/live-chats` | `src/app/(staff-panel)/staff/live-chats/page.jsx` |
| `/staff/login-logs` | `src/app/(staff-panel)/staff/login-logs` | `src/app/(staff-panel)/staff/login-logs/page.jsx` |
| `/staff/mails` | `src/app/(staff-panel)/staff/mails` | `src/app/(staff-panel)/staff/mails/page.jsx` |
| `/staff/mails/[id]` | `src/app/(staff-panel)/staff/mails/[id]` | `src/app/(staff-panel)/staff/mails/[id]/page.jsx` |
| `/staff/meta-chats` | `src/app/(staff-panel)/staff/meta-chats` | `src/app/(staff-panel)/staff/meta-chats/page.jsx` |
| `/staff/meta-chats/facebook` | `src/app/(staff-panel)/staff/meta-chats/facebook` | `src/app/(staff-panel)/staff/meta-chats/facebook/page.jsx` |
| `/staff/meta-chats/instagram` | `src/app/(staff-panel)/staff/meta-chats/instagram` | `src/app/(staff-panel)/staff/meta-chats/instagram/page.jsx` |
| `/staff/meta-chats/whatsapp` | `src/app/(staff-panel)/staff/meta-chats/whatsapp` | `src/app/(staff-panel)/staff/meta-chats/whatsapp/page.jsx` |
| `/staff/notes` | `src/app/(staff-panel)/staff/notes` | `src/app/(staff-panel)/staff/notes/page.jsx` |
| `/staff/notes/[id]` | `src/app/(staff-panel)/staff/notes/[id]` | `src/app/(staff-panel)/staff/notes/[id]/page.jsx` |
| `/staff/notes/new` | `src/app/(staff-panel)/staff/notes/new` | `src/app/(staff-panel)/staff/notes/new/page.jsx` |
| `/staff/notices` | `src/app/(staff-panel)/staff/notices` | `src/app/(staff-panel)/staff/notices/page.jsx` |
| `/staff/notices/[id]` | `src/app/(staff-panel)/staff/notices/[id]` | `src/app/(staff-panel)/staff/notices/[id]/page.jsx` |
| `/staff/orders` | `src/app/(staff-panel)/staff/orders` | `src/app/(staff-panel)/staff/orders/page.jsx` |
| `/staff/orders/[id]` | `src/app/(staff-panel)/staff/orders/[id]` | `src/app/(staff-panel)/staff/orders/[id]/page.jsx` |
| `/staff/orders/cancelled` | `src/app/(staff-panel)/staff/orders/cancelled` | `src/app/(staff-panel)/staff/orders/cancelled/page.jsx` |
| `/staff/orders/completed` | `src/app/(staff-panel)/staff/orders/completed` | `src/app/(staff-panel)/staff/orders/completed/page.jsx` |
| `/staff/orders/pending` | `src/app/(staff-panel)/staff/orders/pending` | `src/app/(staff-panel)/staff/orders/pending/page.jsx` |
| `/staff/orders/returned` | `src/app/(staff-panel)/staff/orders/returned` | `src/app/(staff-panel)/staff/orders/returned/page.jsx` |
| `/staff/parcel-sale` | `src/app/(staff-panel)/staff/parcel-sale` | `src/app/(staff-panel)/staff/parcel-sale/page.jsx` |
| `/staff/pathao` | `src/app/(staff-panel)/staff/pathao` | `src/app/(staff-panel)/staff/pathao/page.jsx` |
| `/staff/payments` | `src/app/(staff-panel)/staff/payments` | `src/app/(staff-panel)/staff/payments/page.jsx` |
| `/staff/price-tags` | `src/app/(staff-panel)/staff/price-tags` | `src/app/(staff-panel)/staff/price-tags/page.jsx` |
| `/staff/profile` | `src/app/(staff-panel)/staff/profile` | `src/app/(staff-panel)/staff/profile/page.jsx` |
| `/staff/profile/security` | `src/app/(staff-panel)/staff/profile/security` | `src/app/(staff-panel)/staff/profile/security/page.jsx` |
| `/staff/purchases` | `src/app/(staff-panel)/staff/purchases` | `src/app/(staff-panel)/staff/purchases/page.jsx` |
| `/staff/reports` | `src/app/(staff-panel)/staff/reports` | `src/app/(staff-panel)/staff/reports/page.jsx` |
| `/staff/reports/expenses` | `src/app/(staff-panel)/staff/reports/expenses` | `src/app/(staff-panel)/staff/reports/expenses/page.jsx` |
| `/staff/reports/payments` | `src/app/(staff-panel)/staff/reports/payments` | `src/app/(staff-panel)/staff/reports/payments/page.jsx` |
| `/staff/reports/sales` | `src/app/(staff-panel)/staff/reports/sales` | `src/app/(staff-panel)/staff/reports/sales/page.jsx` |
| `/staff/reports/stocks` | `src/app/(staff-panel)/staff/reports/stocks` | `src/app/(staff-panel)/staff/reports/stocks/page.jsx` |
| `/staff/returns` | `src/app/(staff-panel)/staff/returns` | `src/app/(staff-panel)/staff/returns/page.jsx` |
| `/staff/sale` | `src/app/(staff-panel)/staff/sale` | `src/app/(staff-panel)/staff/sale/page.jsx` |
| `/staff/spam-devices` | `src/app/(staff-panel)/staff/spam-devices` | `src/app/(staff-panel)/staff/spam-devices/page.jsx` |
| `/staff/staffs` | `src/app/(staff-panel)/staff/staffs` | `src/app/(staff-panel)/staff/staffs/page.jsx` |
| `/staff/staffs/[id]` | `src/app/(staff-panel)/staff/staffs/[id]` | `src/app/(staff-panel)/staff/staffs/[id]/page.jsx` |
| `/staff/staffs/activity-logs` | `src/app/(staff-panel)/staff/staffs/activity-logs` | `src/app/(staff-panel)/staff/staffs/activity-logs/page.jsx` |
| `/staff/staffs/designations` | `src/app/(staff-panel)/staff/staffs/designations` | `src/app/(staff-panel)/staff/staffs/designations/page.jsx` |
| `/staff/staffs/payrolls` | `src/app/(staff-panel)/staff/staffs/payrolls` | `src/app/(staff-panel)/staff/staffs/payrolls/page.jsx` |
| `/staff/staffs/permissions` | `src/app/(staff-panel)/staff/staffs/permissions` | `src/app/(staff-panel)/staff/staffs/permissions/page.jsx` |
| `/staff/steadfast` | `src/app/(staff-panel)/staff/steadfast` | `src/app/(staff-panel)/staff/steadfast/page.jsx` |
| `/staff/suppliers` | `src/app/(staff-panel)/staff/suppliers` | `src/app/(staff-panel)/staff/suppliers/page.jsx` |
| `/staff/tickets` | `src/app/(staff-panel)/staff/tickets` | `src/app/(staff-panel)/staff/tickets/page.jsx` |
| `/staff/tickets/new` | `src/app/(staff-panel)/staff/tickets/new` | `src/app/(staff-panel)/staff/tickets/new/page.jsx` |
| `/staff/users` | `src/app/(staff-panel)/staff/users` | `src/app/(staff-panel)/staff/users/page.jsx` |
| `/staff/users/[id]` | `src/app/(staff-panel)/staff/users/[id]` | `src/app/(staff-panel)/staff/users/[id]/page.jsx` |
| `/staff/vouchers` | `src/app/(staff-panel)/staff/vouchers` | `src/app/(staff-panel)/staff/vouchers/page.jsx` |

### Route vs DB Module Differences
- **Static page routes not in `staff_modules` (3):** `/staff/customers/new`, `/staff/notes/new`, `/staff/tickets/new`

### API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/staff/brands/[id]/image` | `src/app/api/staff/brands/[id]/image/route.js` |
| `/api/staff/brands/[id]` | `src/app/api/staff/brands/[id]/route.js` |
| `/api/staff/brands` | `src/app/api/staff/brands/route.js` |
| `/api/staff/category/[slug]/image` | `src/app/api/staff/category/[slug]/image/route.js` |
| `/api/staff/category/[slug]` | `src/app/api/staff/category/[slug]/route.js` |
| `/api/staff/category` | `src/app/api/staff/category/route.js` |
| `/api/staff/contacts/reports` | `src/app/api/staff/contacts/reports/route.js` |
| `/api/staff/contacts/requests` | `src/app/api/staff/contacts/requests/route.js` |
| `/api/staff/contacts` | `src/app/api/staff/contacts/route.js` |
| `/api/staff/customers/[id]` | `src/app/api/staff/customers/[id]/route.js` |
| `/api/staff/customers` | `src/app/api/staff/customers/route.js` |
| `/api/staff/devices` | `src/app/api/staff/devices/route.js` |
| `/api/staff/exchanges` | `src/app/api/staff/exchanges/route.js` |
| `/api/staff/expenses/item-purchase` | `src/app/api/staff/expenses/item-purchase/route.js` |
| `/api/staff/expenses/management` | `src/app/api/staff/expenses/management/route.js` |
| `/api/staff/expenses` | `src/app/api/staff/expenses/route.js` |
| `/api/staff/expenses/salary-payment` | `src/app/api/staff/expenses/salary-payment/route.js` |
| `/api/staff/internal-notice/[id]` | `src/app/api/staff/internal-notice/[id]/route.js` |
| `/api/staff/internal-notice` | `src/app/api/staff/internal-notice/route.js` |
| `/api/staff/issues/manager` | `src/app/api/staff/issues/manager/route.js` |
| `/api/staff/issues` | `src/app/api/staff/issues/route.js` |
| `/api/staff/issues/staff` | `src/app/api/staff/issues/staff/route.js` |
| `/api/staff/items/[slug]/image` | `src/app/api/staff/items/[slug]/image/route.js` |
| `/api/staff/items/[slug]` | `src/app/api/staff/items/[slug]/route.js` |
| `/api/staff/items` | `src/app/api/staff/items/route.js` |
| `/api/staff/live-chats/[id]` | `src/app/api/staff/live-chats/[id]/route.js` |
| `/api/staff/live-chats` | `src/app/api/staff/live-chats/route.js` |
| `/api/staff/login-logs` | `src/app/api/staff/login-logs/route.js` |
| `/api/staff/mails/[id]` | `src/app/api/staff/mails/[id]/route.js` |
| `/api/staff/mails` | `src/app/api/staff/mails/route.js` |
| `/api/staff/meta-chats/facebook` | `src/app/api/staff/meta-chats/facebook/route.js` |
| `/api/staff/meta-chats/instagram` | `src/app/api/staff/meta-chats/instagram/route.js` |
| `/api/staff/meta-chats` | `src/app/api/staff/meta-chats/route.js` |
| `/api/staff/meta-chats/whatsapp` | `src/app/api/staff/meta-chats/whatsapp/route.js` |
| `/api/staff/notes/[id]` | `src/app/api/staff/notes/[id]/route.js` |
| `/api/staff/notes` | `src/app/api/staff/notes/route.js` |
| `/api/staff/notices/[id]` | `src/app/api/staff/notices/[id]/route.js` |
| `/api/staff/notices` | `src/app/api/staff/notices/route.js` |
| `/api/staff/orders/[id]` | `src/app/api/staff/orders/[id]/route.js` |
| `/api/staff/orders/cancelled` | `src/app/api/staff/orders/cancelled/route.js` |
| `/api/staff/orders/completed` | `src/app/api/staff/orders/completed/route.js` |
| `/api/staff/orders/pending` | `src/app/api/staff/orders/pending/route.js` |
| `/api/staff/orders/returned` | `src/app/api/staff/orders/returned/route.js` |
| `/api/staff/orders` | `src/app/api/staff/orders/route.js` |
| `/api/staff/parcel-sale` | `src/app/api/staff/parcel-sale/route.js` |
| `/api/staff/pathao/locations` | `src/app/api/staff/pathao/locations/route.js` |
| `/api/staff/pathao` | `src/app/api/staff/pathao/route.js` |
| `/api/staff/payments` | `src/app/api/staff/payments/route.js` |
| `/api/staff/price-tags` | `src/app/api/staff/price-tags/route.js` |
| `/api/staff/profile` | `src/app/api/staff/profile/route.js` |
| `/api/staff/profile/salary` | `src/app/api/staff/profile/salary/route.js` |
| `/api/staff/profile/security` | `src/app/api/staff/profile/security/route.js` |
| `/api/staff/purchases/[id]` | `src/app/api/staff/purchases/[id]/route.js` |
| `/api/staff/purchases` | `src/app/api/staff/purchases/route.js` |
| `/api/staff/reports/expenses` | `src/app/api/staff/reports/expenses/route.js` |
| `/api/staff/reports/payments` | `src/app/api/staff/reports/payments/route.js` |
| `/api/staff/reports` | `src/app/api/staff/reports/route.js` |
| `/api/staff/reports/sales` | `src/app/api/staff/reports/sales/route.js` |
| `/api/staff/reports/stocks` | `src/app/api/staff/reports/stocks/route.js` |
| `/api/staff/returns` | `src/app/api/staff/returns/route.js` |
| `/api/staff` | `src/app/api/staff/route.js` |
| `/api/staff/sale` | `src/app/api/staff/sale/route.js` |
| `/api/staff/spam-devices` | `src/app/api/staff/spam-devices/route.js` |
| `/api/staff/steadfast` | `src/app/api/staff/steadfast/route.js` |
| `/api/staff/suppliers/[id]` | `src/app/api/staff/suppliers/[id]/route.js` |
| `/api/staff/suppliers` | `src/app/api/staff/suppliers/route.js` |
| `/api/staff/tickets/[id]` | `src/app/api/staff/tickets/[id]/route.js` |
| `/api/staff/tickets` | `src/app/api/staff/tickets/route.js` |
| `/api/staff/users/[id]` | `src/app/api/staff/users/[id]/route.js` |
| `/api/staff/users` | `src/app/api/staff/users/route.js` |
| `/api/staff/vouchers` | `src/app/api/staff/vouchers/route.js` |

### Auth API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/staff-auth/recovery` | `src/app/api/staff-auth/recovery/route.js` |
| `/api/staff-auth` | `src/app/api/staff-auth/route.js` |
| `/api/staff-auth/signin` | `src/app/api/staff-auth/signin/route.js` |
| `/api/staff-auth/verify/[token]` | `src/app/api/staff-auth/verify/[token]/route.js` |

### Component Files
- `src/components/staff/Context.jsx`
- `src/components/staff/auth/forms/Recovery.jsx`
- `src/components/staff/auth/forms/Signin.jsx`
- `src/components/staff/panel/bars/Navbar.jsx`
- `src/components/staff/panel/bars/Sidebar.jsx`
- `src/components/staff/panel/forms/Customers.jsx`
- `src/components/staff/panel/forms/Notes.jsx`
- `src/components/staff/panel/forms/Tickets.jsx`
- `src/components/staff/panel/pages/ParcelSaleClient.jsx`

## 4. User Panel

- **App folder:** `src/app/(user-panel)`
- **API folder:** `src/app/api/user`
- **Components folder:** `src/components/user`
- **Page routes:** 14 | **Subfolders:** 14 | **API routes:** 15 | **Component files:** 9

### Page Folders & Routes
| Route | Folder | Page File |
| :--- | :--- | :--- |
| `/user` | `src/app/(user-panel)/user` | `src/app/(user-panel)/user/page.jsx` |
| `/user/[id]` | `src/app/(user-panel)/user/[id]` | `src/app/(user-panel)/user/[id]/page.jsx` |
| `/user/[id]/activity` | `src/app/(user-panel)/user/[id]/activity` | `src/app/(user-panel)/user/[id]/activity/page.jsx` |
| `/user/[id]/addresses` | `src/app/(user-panel)/user/[id]/addresses` | `src/app/(user-panel)/user/[id]/addresses/page.jsx` |
| `/user/[id]/orders` | `src/app/(user-panel)/user/[id]/orders` | `src/app/(user-panel)/user/[id]/orders/page.jsx` |
| `/user/[id]/orders/[orderId]` | `src/app/(user-panel)/user/[id]/orders/[orderId]` | `src/app/(user-panel)/user/[id]/orders/[orderId]/page.jsx` |
| `/user/[id]/payments` | `src/app/(user-panel)/user/[id]/payments` | `src/app/(user-panel)/user/[id]/payments/page.jsx` |
| `/user/[id]/returns` | `src/app/(user-panel)/user/[id]/returns` | `src/app/(user-panel)/user/[id]/returns/page.jsx` |
| `/user/[id]/review` | `src/app/(user-panel)/user/[id]/review` | `src/app/(user-panel)/user/[id]/review/page.jsx` |
| `/user/[id]/security` | `src/app/(user-panel)/user/[id]/security` | `src/app/(user-panel)/user/[id]/security/page.jsx` |
| `/user/[id]/settings` | `src/app/(user-panel)/user/[id]/settings` | `src/app/(user-panel)/user/[id]/settings/page.jsx` |
| `/user/[id]/tickets` | `src/app/(user-panel)/user/[id]/tickets` | `src/app/(user-panel)/user/[id]/tickets/page.jsx` |
| `/user/[id]/vouchers` | `src/app/(user-panel)/user/[id]/vouchers` | `src/app/(user-panel)/user/[id]/vouchers/page.jsx` |
| `/user/[id]/wishlist` | `src/app/(user-panel)/user/[id]/wishlist` | `src/app/(user-panel)/user/[id]/wishlist/page.jsx` |

### API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/user/activity` | `src/app/api/user/activity/route.js` |
| `/api/user/addresses` | `src/app/api/user/addresses/route.js` |
| `/api/user/cart` | `src/app/api/user/cart/route.js` |
| `/api/user/checkout/promo` | `src/app/api/user/checkout/promo/route.js` |
| `/api/user/checkout` | `src/app/api/user/checkout/route.js` |
| `/api/user/orders/[id]` | `src/app/api/user/orders/[id]/route.js` |
| `/api/user/orders` | `src/app/api/user/orders/route.js` |
| `/api/user/payments` | `src/app/api/user/payments/route.js` |
| `/api/user/returns` | `src/app/api/user/returns/route.js` |
| `/api/user/reviews` | `src/app/api/user/reviews/route.js` |
| `/api/user/security` | `src/app/api/user/security/route.js` |
| `/api/user/settings` | `src/app/api/user/settings/route.js` |
| `/api/user/tickets` | `src/app/api/user/tickets/route.js` |
| `/api/user/vouchers` | `src/app/api/user/vouchers/route.js` |
| `/api/user/wishlist` | `src/app/api/user/wishlist/route.js` |

### Auth Pages
| Route | File |
| :--- | :--- |
| `/user-auth` | `src/app/(home)/user-auth/page.jsx` |
| `/user-auth/recovery` | `src/app/(home)/user-auth/recovery/page.jsx` |
| `/user-auth/signin` | `src/app/(home)/user-auth/signin/page.jsx` |
| `/user-auth/signup` | `src/app/(home)/user-auth/signup/page.jsx` |
| `/user-auth/verify` | `src/app/(home)/user-auth/verify/page.jsx` |

### Auth API Routes
| Endpoint | File |
| :--- | :--- |
| `/api/user-auth/recovery` | `src/app/api/user-auth/recovery/route.js` |
| `/api/user-auth` | `src/app/api/user-auth/route.js` |
| `/api/user-auth/signin` | `src/app/api/user-auth/signin/route.js` |
| `/api/user-auth/signup` | `src/app/api/user-auth/signup/route.js` |
| `/api/user-auth/verify/[token]` | `src/app/api/user-auth/verify/[token]/route.js` |
| `/api/user-auth/verify` | `src/app/api/user-auth/verify/route.js` |

### Component Files
- `src/components/user/auth/bars/Recovery.jsx`
- `src/components/user/auth/bars/Signin.jsx`
- `src/components/user/auth/bars/Signup.jsx`
- `src/components/user/auth/bars/Verify.jsx`
- `src/components/user/panel/bars/Footer.jsx`
- `src/components/user/panel/bars/Sidebar.jsx`
- `src/components/user/panel/forms/Review.jsx`
- `src/components/user/panel/forms/Ticket.jsx`
- `src/components/user/panel/slips/OrderSlip.jsx`
