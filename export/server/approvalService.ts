import { storage } from "./storage";
import type { ApprovalAction, ApprovalRule, Role, UserProfile } from "@shared/schema";

interface ApprovalCheckResult {
  required: boolean;
  reason?: string;
  matchingRule?: ApprovalRule;
  requiredRole?: Role;
}

interface ApprovalContext {
  userProfile?: UserProfile;
  userRole?: Role;
  canApprove: boolean;
  approvalLimit?: number;
  mustEscalate: boolean;
  escalationReason?: string;
}

export class ApprovalService {
  async checkApprovalRequired(amount: number, userId?: string): Promise<ApprovalCheckResult> {
    const rules = await storage.getApprovalRules();
    const activeRules = rules.filter(r => r.isActive);
    
    if (activeRules.length === 0) {
      return { required: false };
    }
    
    const matchingRule = activeRules.find(rule => {
      const meetsMin = amount >= rule.minAmount;
      const meetsMax = rule.maxAmount === null || amount <= rule.maxAmount;
      return meetsMin && meetsMax;
    });
    
    if (!matchingRule) {
      const lowestRule = activeRules[0];
      if (amount < lowestRule.minAmount) {
        return { required: false, reason: `Amount $${amount.toFixed(2)} is below approval threshold of $${lowestRule.minAmount.toFixed(2)}` };
      }
      return { required: true, reason: "Amount exceeds all configured approval tiers" };
    }
    
    let requiredRole: Role | undefined;
    if (matchingRule.requiredRoleId) {
      const roles = await storage.getRoles();
      requiredRole = roles.find(r => r.id === matchingRule.requiredRoleId);
    }
    
    return {
      required: true,
      reason: `Amount $${amount.toFixed(2)} requires approval for tier "${matchingRule.name}"`,
      matchingRule,
      requiredRole
    };
  }
  
  async getUserApprovalContext(userId: string, amount: number): Promise<ApprovalContext> {
    const userProfile = await storage.getUserProfile(userId);
    
    if (!userProfile) {
      return {
        canApprove: false,
        mustEscalate: true,
        escalationReason: "User profile not found"
      };
    }
    
    let userRole: Role | undefined;
    if (userProfile.roleId) {
      const roles = await storage.getRoles();
      userRole = roles.find(r => r.id === userProfile.roleId);
    }
    
    // Check for unlimited approval: either explicit "approve:*" or wildcard "*" permission
    const hasUnlimitedApproval = userRole?.permissions?.includes("approve:*") || userRole?.permissions?.includes("*");
    const approvalLimit = userProfile.approvalLimit;
    
    if (hasUnlimitedApproval) {
      return {
        userProfile,
        userRole,
        canApprove: true,
        mustEscalate: false
      };
    }
    
    if (approvalLimit !== null && approvalLimit !== undefined) {
      if (amount <= approvalLimit) {
        return {
          userProfile,
          userRole,
          canApprove: true,
          approvalLimit,
          mustEscalate: false
        };
      } else {
        return {
          userProfile,
          userRole,
          canApprove: false,
          approvalLimit,
          mustEscalate: true,
          escalationReason: `Amount $${amount.toFixed(2)} exceeds your approval limit of $${approvalLimit.toFixed(2)}`
        };
      }
    }
    
    const hasLimitedApproval = userRole?.permissions?.includes("approve:limited");
    if (hasLimitedApproval) {
      return {
        userProfile,
        userRole,
        canApprove: false,
        mustEscalate: true,
        escalationReason: "Your role has limited approval permissions but no limit is configured"
      };
    }
    
    return {
      userProfile,
      userRole,
      canApprove: false,
      mustEscalate: true,
      escalationReason: "Your role does not have approval permissions"
    };
  }
  
  async recordApprovalAction(
    emailId: number,
    userId: string,
    action: 'approved' | 'rejected' | 'escalated',
    amount?: number,
    notes?: string
  ): Promise<ApprovalAction> {
    const email = await storage.getProcessedEmailById(emailId);
    const actualAmount = amount ?? email?.total ?? 0;
    
    return storage.createApprovalAction({
      emailId,
      userId,
      action,
      amount: actualAmount,
      notes: notes ?? null
    });
  }
  
  async getApprovalHistory(emailId: number): Promise<ApprovalAction[]> {
    return storage.getApprovalActions(emailId);
  }
  
  async determineApprovalAction(
    userId: string,
    emailId: number
  ): Promise<{
    allowedAction: 'approved' | 'escalated';
    reason: string;
    context: ApprovalContext;
  }> {
    const email = await storage.getProcessedEmailById(emailId);
    if (!email) {
      throw new Error("Email not found");
    }
    
    const amount = email.total || 0;
    const context = await this.getUserApprovalContext(userId, amount);
    
    if (context.canApprove && !context.mustEscalate) {
      return {
        allowedAction: 'approved',
        reason: context.approvalLimit 
          ? `Approved within limit of $${context.approvalLimit.toFixed(2)}`
          : 'User has unlimited approval authority',
        context
      };
    }
    
    return {
      allowedAction: 'escalated',
      reason: context.escalationReason || 'Requires higher-level approval',
      context
    };
  }
}

export const approvalService = new ApprovalService();
