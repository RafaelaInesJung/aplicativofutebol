
import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator, Alert, Platform, Share, Image, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';
import { AppHeader } from '../../components/AppHeader';
import { useTheme } from '../../context/ThemeContext';

type GroupDetails = {
    id: string;
    name: string;
    code: string;
    max_players: number;
    owner_id: string;

};

type Member = {
    user_id: string;
    full_name: string;
    role: string;
    avatar_url?: string;
};

type Match = {
    id: string;
    sport: string;
    scheduled_at: string;
    location: string;
    status: string;
    confirmed_count: number;
    user_rsvp: boolean;
    user_declined: boolean;
    has_teams: boolean;
    is_past: boolean;
};

export default function TeamDetailsScreen() {
    const { id } = useLocalSearchParams();
    const [group, setGroup] = useState<GroupDetails | null>(null);
    const [members, setMembers] = useState<Member[]>([]);
    const [matches, setMatches] = useState<Match[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentUser, setCurrentUser] = useState<string | null>(null);
    const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
    const [promotingId, setPromotingId] = useState<string | null>(null);
    const [rsvpLoading, setRsvpLoading] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'matches' | 'members'>('matches');
    const { theme, colors } = useTheme();
    const { width } = useWindowDimensions();

    const checkAuthError = async (error: any) => {
        console.error('Auth Error Check:', error);
        if (error?.message?.includes('Refresh Token') || error?.message?.includes('Not Found') || error?.code === 'PGRST301') {
            await supabase.auth.signOut();
            router.replace('/');
            return true;
        }
        return false;
    };

    useEffect(() => {
        if (id) fetchTeamDetails();
    }, [id]);

    const fetchTeamDetails = async () => {
        try {
            const groupId = Array.isArray(id) ? id[0] : id;
            if (!groupId) {
                setLoading(false);
                return;
            }

            const { data: { user } } = await supabase.auth.getUser();
            if (user) setCurrentUser(user.id);

            // 1. Fetch Group
            const { data: groupData, error: groupError } = await supabase
                .from('groups')
                .select('*')
                .eq('id', groupId)
                .single();

            if (groupError) throw groupError;
            setGroup(groupData);

            // 2. Fetch Members
            const { data: membersData, error: membersError } = await supabase
                .from('group_members')
                .select(`
                    user_id,
                    role,
                    profiles(
                        full_name,
                        avatar_url
                    )
                `)
                .eq('group_id', groupId);

            if (membersError) throw membersError;

            const formattedMembers = membersData.map((m: any) => ({
                user_id: m.user_id,
                full_name: m.profiles?.full_name || 'Jogador',
                avatar_url: m.profiles?.avatar_url,
                role: m.role
            }));
            setMembers(formattedMembers);

            if (user) {
                const myMember = formattedMembers.find(m => m.user_id === user.id);
                if (myMember) setCurrentUserRole(myMember.role);
            }

            // 3. Fetch Matches & RSVPs
            const { data: matchesData, error: matchesError } = await supabase
                .from('matches')
                .select(`
                    *,
                    match_players(user_id, team, status)
                `)
                .eq('group_id', groupId)
                .in('status', ['open', 'finished'])
                .order('scheduled_at', { ascending: true });

            if (matchesError) throw matchesError;

            const formattedMatches = matchesData.map((m: any) => {
                const myRsvp = user ? m.match_players?.find((p: any) => p.user_id === user.id) : null;
                // Confirmed count only counts 'confirmed'
                const confirmedCount = m.match_players?.filter((p: any) => p.status === 'confirmed').length || 0;

                const isPast = new Date(m.scheduled_at) < new Date();

                return {
                    id: m.id,
                    sport: m.sport,
                    scheduled_at: m.scheduled_at,
                    location: m.location,
                    status: m.status,
                    confirmed_count: confirmedCount,
                    user_rsvp: myRsvp?.status === 'confirmed',
                    user_declined: myRsvp?.status === 'declined',
                    has_teams: m.match_players?.some((p: any) => p.team !== null && p.status === 'confirmed') || false,
                    is_past: isPast
                };
            });
            setMatches(formattedMatches);

        } catch (error) {
            if (await checkAuthError(error)) return;
            Alert.alert('Erro', 'Erro ao carregar time.');
            console.error(error);
            router.back();
        } finally {
            setLoading(false);
        }
    };

    const handleRSVP = async (matchId: string, willGo: boolean) => {
        if (!currentUser) return;
        setRsvpLoading(matchId);
        try {
            const status = willGo ? 'confirmed' : 'declined';

            // Upsert: Insert or Update based on match_id + user_id unique constraint
            const { error } = await supabase
                .from('match_players')
                .upsert(
                    {
                        match_id: matchId,
                        user_id: currentUser,
                        status: status
                    },
                    { onConflict: 'match_id, user_id' }
                );

            if (error) throw error;
            await fetchTeamDetails();
        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível confirmar presença.');
            console.error(error);
        } finally {
            setRsvpLoading(null);
        }
    };

    const copyCode = async () => {
        if (group?.code) {
            await Clipboard.setStringAsync(group.code);
            Alert.alert('Copiado!', 'Código do time copiado para a área de transferência.');
        }
    };

    const shareCode = async () => {
        if (!group?.code) return;
        const message = `Entre no meu time do RoolPlay! Código: ${group.code}`;

        if (Platform.OS === 'web') {
            if (navigator.share) {
                try {
                    await navigator.share({
                        title: 'Compartilhar Time',
                        text: message,
                    });
                } catch (error) {
                    console.log('Share error or cancelled', error);
                }
            } else {
                // Fallback for browsers that don't support navigator.share
                await Clipboard.setStringAsync(group.code);
                Alert.alert('Código Copiado', 'Seu navegador não suporta compartilhamento direto. O código foi copiado para você enviar manualmente.');
            }
        } else {
            try {
                await Share.share({ message });
            } catch (error) {
                console.error(error);
            }
        }
    };

    const handleDeleteMatch = async (matchId: string) => {
        if (!isCaptain) return;

        const confirmDelete = () => {
            if (Platform.OS === 'web') {
                return window.confirm('Tem certeza que deseja excluir esta partida?');
            }
            return new Promise((resolve) => {
                Alert.alert(
                    'Excluir Partida',
                    'Tem certeza que deseja excluir esta partida?',
                    [
                        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                        { text: 'Excluir', style: 'destructive', onPress: () => resolve(true) }
                    ]
                );
            });
        }

        const confirmed = await confirmDelete();
        if (!confirmed) return;

        try {
            // 1. Delete players/RSVPs first (Manual Cascade)
            const { error: playersError } = await supabase
                .from('match_players')
                .delete()
                .eq('match_id', matchId);

            if (playersError) throw playersError;

            // 2. Delete the match - using select() to verify it actually happened
            const { error, data } = await supabase
                .from('matches')
                .delete()
                .eq('id', matchId)
                .select();

            if (error) throw error;

            // Check if anything was actually deleted
            if (!data || data.length === 0) {
                throw new Error('Nenhuma partida foi excluída. Verifique suas permissões (RLS).');
            }

            setMatches(prev => prev.filter(m => m.id !== matchId));
            Alert.alert('Sucesso', 'Partida excluída permanentemente.');
        } catch (error: any) {
            console.error('Error deleting match:', error);
            Alert.alert('Erro', error.message || 'Não foi possível excluir a partida.');
        }
    };

    const handlePromoteToCaptain = async (memberId: string) => {
        console.log('DEBUG: Promoting member:', memberId, 'in group:', id);

        const captainsCount = members.filter(m => m.role === 'owner' || m.role === 'captain').length;

        if (captainsCount >= 5) {
            Alert.alert('Limite Atingido', 'Um time pode ter no máximo 5 capitães.');
            return;
        }

        const groupId = Array.isArray(id) ? id[0] : id;
        if (!groupId) return;

        setPromotingId(memberId);
        try {
            const { data, error, status } = await supabase
                .from('group_members')
                .update({ role: 'captain' })
                .eq('group_id', groupId)
                .eq('user_id', memberId)
                .select();

            console.log('DEBUG: Update response:', { data, status, error });

            if (error) throw error;

            if (!data || data.length === 0) {
                console.warn('DEBUG: No rows updated. Check RLS or IDs.');
                Alert.alert('Erro', 'Nenhuma alteração feita. Verifique suas permissões.');
                return;
            }

            Alert.alert('Sucesso', 'Jogador promovido a Capitão!');
            await fetchTeamDetails();
        } catch (error: any) {
            if (await checkAuthError(error)) return;
            Alert.alert('Erro', 'Não foi possível promover: ' + (error.message || JSON.stringify(error)));
            console.error('Promotion error:', error);
        } finally {
            setPromotingId(null);
        }
    };

    const handleLeaveTeam = async () => {
        const isOwner = currentUserRole === 'owner';
        const memberCount = members.length;

        const confirmLeave = () => {
            const message = isOwner
                ? 'Você é o dono deste time. Ao sair, a posse será transferida para outro membro. Deseja continuar?'
                : 'Tem certeza que deseja sair deste time?';

            if (Platform.OS === 'web') {
                return window.confirm(message);
            }
            return new Promise((resolve) => {
                Alert.alert(
                    'Sair do Time',
                    message,
                    [
                        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                        { text: 'SAIR', style: 'destructive', onPress: () => resolve(true) }
                    ]
                );
            });
        }

        const confirmed = await confirmLeave();
        if (!confirmed) return;

        setLoading(true);
        try {
            // 1. Succession Logic if Owner
            if (isOwner && memberCount > 1) {
                // Find replacement: Next captain or next member
                const candidates = members.filter(m => m.user_id !== currentUser);
                const nextOwner = candidates.find(m => m.role === 'captain') || candidates[0];

                // Transfer owner_id in groups table
                const { error: groupError } = await supabase
                    .from('groups')
                    .update({ owner_id: nextOwner.user_id })
                    .eq('id', id);

                if (groupError) throw groupError;

                // Update role in group_members table
                const { error: roleError } = await supabase
                    .from('group_members')
                    .update({ role: 'owner' })
                    .eq('group_id', id)
                    .eq('user_id', nextOwner.user_id);

                if (roleError) throw roleError;
            }

            // 2. Remove the member
            const { error: leaveError } = await supabase
                .from('group_members')
                .delete()
                .eq('group_id', id)
                .eq('user_id', currentUser);

            if (leaveError) throw leaveError;

            // 3. If it was the last member
            if (memberCount === 1) {
                await supabase.from('groups').delete().eq('id', id);
            }

            Alert.alert('Sucesso', 'Você saiu do time.');
            router.replace('/dashboard');

        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível sair do time.');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const isCaptain = currentUserRole === 'owner' || currentUserRole === 'captain';

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <ResponsiveContainer>
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={Colors.brand.gold} />
                    </View>
                </ResponsiveContainer>
            </SafeAreaView>
        );
    }

    if (!group) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <AppHeader title="TIME" showBack={true} />
                <View style={styles.loadingContainer}>
                    <Text style={{ color: colors.text }}>Time não encontrado ou erro no carregamento.</Text>
                    <Pressable onPress={() => router.replace('/dashboard')} style={[styles.settingsBtn, { marginTop: 20, width: 200 }]}>
                        <Text style={styles.settingsBtnText}>Voltar ao Início</Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    title="TIME"
                    showBack={true}
                    showLogout={true}
                />
                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={Platform.OS === 'web'}>
                        {/* Team Header */}
                        <View style={styles.headerHero}>
                            <View style={styles.teamBadgeContainer}>
                                <View style={styles.teamIconCircle}>
                                    <Text style={styles.teamIconText}>{group.name.substring(0, 2).toUpperCase()}</Text>
                                </View>
                                <View>
                                    <Text style={[styles.teamName, { color: colors.text }]}>{group.name}</Text>
                                    <View style={styles.codeRow}>
                                        <Text style={[styles.codeLabel, { color: colors.subText }]}>CÓDIGO:</Text>
                                        <Text style={[styles.codeValue, { color: Colors.brand.gold }]}>{group.code}</Text>
                                    </View>
                                </View>
                            </View>
                        </View>

                        {/* Invite Actions Card */}
                        <View style={styles.inviteCard}>
                            <View style={styles.inviteCardHeader}>
                                <Text style={styles.inviteCardTitle}>CONVIDAR AMIGOS</Text>
                            </View>
                            <View style={styles.inviteActions}>
                                <Pressable style={styles.inviteBtn} onPress={copyCode}>
                                    <Text style={styles.inviteBtnText}>COPIAR</Text>
                                </Pressable>
                                <Pressable style={styles.inviteBtn} onPress={shareCode}>
                                    <Text style={styles.inviteBtnText}>COMPARTILHAR</Text>
                                </Pressable>
                            </View>
                        </View>

                        {/* Administration Section (Match Creation) */}
                        {isCaptain && (
                            <Pressable
                                style={styles.createMatchBtn}
                                onPress={() => router.push({
                                    pathname: '/game/new',
                                    params: { groupId: group.id, groupName: group.name }
                                })}
                            >
                                <View style={styles.createMatchIcon}>
                                    <Text style={{ fontSize: 24 }}>📅</Text>
                                </View>
                                <View>
                                    <Text style={styles.createMatchTitle}>MARCAR PARTIDA</Text>
                                    <Text style={styles.createMatchSubtitle}>Agende o próximo jogo</Text>
                                </View>
                            </Pressable>
                        )}

                        {/* Tabs */}
                        <View style={styles.tabsContainer}>
                            <Pressable
                                style={[styles.tab, activeTab === 'matches' && styles.activeTab]}
                                onPress={() => setActiveTab('matches')}
                            >
                                <Text style={[styles.tabText, activeTab === 'matches' && styles.activeTabText]}>PARTIDAS</Text>
                            </Pressable>
                            <Pressable
                                style={[styles.tab, activeTab === 'members' && styles.activeTab]}
                                onPress={() => setActiveTab('members')}
                            >
                                <Text style={[styles.tabText, activeTab === 'members' && styles.activeTabText]}>JOGADORES</Text>
                            </Pressable>
                        </View>

                        {activeTab === 'matches' ? (
                            <View style={styles.matchesList}>
                                {matches.length === 0 ? (
                                    <View style={styles.emptyContainer}>
                                        <Text style={styles.emptyText}>Nenhuma partida agendada.</Text>
                                    </View>
                                ) : (
                                    matches.map(match => (
                                        <View key={match.id} style={styles.matchCardContainer}>
                                            <Pressable
                                                style={styles.matchCard}
                                                onPress={() => router.push(`/game/${match.id}`)}
                                            >
                                                <View style={styles.matchBadgeArea}>
                                                    <View style={styles.sportTag}>
                                                        <Text style={styles.sportTagText}>{match.sport.toUpperCase()}</Text>
                                                    </View>
                                                    <View style={styles.statusRow}>
                                                        <View style={[styles.statusDot, { backgroundColor: match.status === 'open' ? '#4CD964' : '#FFD700' }]} />
                                                        <Text style={[styles.statusText, { color: match.status === 'open' ? '#4CD964' : '#FFD700' }]}>
                                                            {match.status === 'open' ? 'Aberta' : 'Iniciada'}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <View style={styles.matchMainInfo}>
                                                    <View style={styles.dateTimeContainer}>
                                                        <View style={styles.dateBox}>
                                                            <Text style={styles.dateDay}>{new Date(match.scheduled_at).getDate()}</Text>
                                                            <Text style={styles.dateMonth}>
                                                                {new Date(match.scheduled_at).toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase()}
                                                            </Text>
                                                        </View>
                                                        <View style={styles.timeInfo}>
                                                            <Text style={styles.matchTime}>
                                                                {new Date(match.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                                            </Text>
                                                            <Text style={styles.matchLocation} numberOfLines={1}>{match.location}</Text>
                                                        </View>
                                                    </View>

                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                        {isCaptain && (
                                                            <Pressable
                                                                onPress={(e) => {
                                                                    e.stopPropagation();
                                                                    handleDeleteMatch(match.id);
                                                                }}
                                                                style={{ padding: 8, backgroundColor: 'rgba(239, 68, 68, 0.15)', borderRadius: 12 }}
                                                            >
                                                                <Text style={{ fontSize: 16 }}>🗑️</Text>
                                                            </Pressable>
                                                        )}
                                                        <View style={styles.matchArrow}>
                                                            <Text style={styles.arrowText}>→</Text>
                                                        </View>
                                                    </View>
                                                </View>

                                                <View style={styles.confirmedRow}>
                                                    <Text style={styles.confirmedText}>
                                                        ✅ {match.confirmed_count} JOGADORES CONFIRMADOS
                                                    </Text>
                                                </View>
                                            </Pressable>

                                            {!match.is_past ? (
                                                <View style={styles.rsvpActions}>
                                                    <Pressable
                                                        style={[styles.rsvpBtn, match.user_rsvp && styles.rsvpBtnActive]}
                                                        onPress={() => handleRSVP(match.id, true)}
                                                        disabled={rsvpLoading === match.id}
                                                    >
                                                        <Text style={[styles.rsvpBtnText, match.user_rsvp && styles.rsvpBtnTextActive]}>
                                                            {rsvpLoading === match.id && !match.user_rsvp ? '...' : 'VOU'}
                                                        </Text>
                                                    </Pressable>
                                                    <Pressable
                                                        style={[styles.rsvpBtn, match.user_declined && styles.rsvpBtnInactive]}
                                                        onPress={() => handleRSVP(match.id, false)}
                                                        disabled={rsvpLoading === match.id}
                                                    >
                                                        <Text style={[styles.rsvpBtnText, match.user_declined && styles.rsvpBtnTextInactive]}>
                                                            {rsvpLoading === match.id && match.user_rsvp ? '...' : 'NÃO VOU'}
                                                        </Text>
                                                    </Pressable>
                                                </View>
                                            ) : (
                                                <View style={[styles.rsvpActions, { justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.2)' }]}>
                                                    <Text style={{ color: 'gray', fontWeight: 'bold' }}>PARTIDA FINALIZADA</Text>
                                                </View>
                                            )}
                                        </View>
                                    ))
                                )}
                            </View>
                        ) : (
                            <View style={styles.membersList}>
                                {members.map(member => (
                                    <View key={member.user_id} style={styles.memberCard}>
                                        {member.avatar_url ? (
                                            <Image
                                                source={{ uri: member.avatar_url }}
                                                style={styles.memberAvatar}
                                                resizeMode="cover"
                                            />
                                        ) : (
                                            <View style={[styles.memberAvatar, styles.memberAvatarPlaceholder]}>
                                                <Text style={styles.memberAvatarText}>{member.full_name.substring(0, 1).toUpperCase()}</Text>
                                            </View>
                                        )}
                                        <View style={styles.memberInfo}>
                                            <Text style={styles.memberName}>{member.full_name}</Text>
                                            <Text style={[styles.memberRole, { color: colors.subText }]}>
                                                {member.role === 'owner' ? 'Dono' : member.role === 'captain' ? 'Capitão' : 'Jogador'}
                                            </Text>
                                        </View>
                                        {isCaptain && member.role === 'member' && (
                                            <Pressable
                                                style={styles.promoteBtn}
                                                onPress={() => handlePromoteToCaptain(member.user_id)}
                                                disabled={!!promotingId}
                                            >
                                                {promotingId === member.user_id ? (
                                                    <ActivityIndicator size="small" color={Colors.brand.gold} />
                                                ) : (
                                                    <Text style={styles.promoteBtnText}>PROMOVER</Text>
                                                )}
                                            </Pressable>
                                        )}
                                        {(member.role === 'owner' || member.role === 'captain') && (
                                            <View style={styles.captainBadge}>
                                                <Text style={styles.captainBadgeText}>C</Text>
                                            </View>
                                        )}
                                    </View>
                                ))}
                            </View>
                        )}

                        <View style={styles.footerActions}>
                            {isCaptain && (
                                <Pressable
                                    style={styles.settingsBtn}
                                    onPress={() => router.push(`/team/edit/${id}`)}
                                >
                                    <Text style={styles.settingsBtnText}>Configurações do Time</Text>
                                </Pressable>
                            )}

                            <Pressable
                                style={styles.leaveBtn}
                                onPress={handleLeaveTeam}
                            >
                                <Text style={styles.leaveBtnText}>Sair do Time</Text>
                            </Pressable>
                        </View>
                    </ScrollView>
                </ResponsiveContainer >
            </View >
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        paddingBottom: 80,
        maxWidth: 800,
        width: '100%',
        alignSelf: 'center',
    },
    headerHero: {
        padding: 24,
    },
    teamBadgeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
    },
    teamIconCircle: {
        width: 72,
        height: 72,
        borderRadius: 24,
        backgroundColor: Colors.brand.gold,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    teamIconText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 28,
    },
    teamName: {
        fontSize: 24,
        fontWeight: '900',
        marginBottom: 6,
        letterSpacing: -0.5,
    },
    codeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    codeLabel: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1,
    },
    codeValue: {
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 1,
    },
    inviteCard: {
        backgroundColor: Colors.brand.purple,
        marginHorizontal: 24,
        padding: 20,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.15)',
        marginBottom: 24,
    },
    inviteCardHeader: {
        marginBottom: 16,
    },
    inviteCardTitle: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 1,
    },
    inviteActions: {
        flexDirection: 'row',
        gap: 12,
    },
    inviteBtn: {
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.08)',
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    inviteBtnText: {
        color: '#fff',
        fontWeight: '800',
        fontSize: 12,
        letterSpacing: 0.5,
    },
    createMatchBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.brand.gold,
        marginHorizontal: 24,
        padding: 20,
        borderRadius: 24,
        marginBottom: 32,
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    },
    createMatchIcon: {
        width: 54,
        height: 54,
        borderRadius: 16,
        backgroundColor: 'rgba(0,0,0,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 20,
    },
    createMatchTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#000',
        letterSpacing: -0.5,
    },
    createMatchSubtitle: {
        fontSize: 13,
        color: 'rgba(0,0,0,0.6)',
        fontWeight: '700',
    },
    tabsContainer: {
        flexDirection: 'row',
        paddingHorizontal: 24,
        gap: 16,
        marginBottom: 24,
    },
    tab: {
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    activeTab: {
        backgroundColor: Colors.brand.purple,
        borderColor: 'rgba(255,215,0,0.2)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 4,
    },
    tabText: {
        color: 'rgba(255,255,255,0.4)',
        fontWeight: '900',
        fontSize: 12,
        letterSpacing: 1,
    },
    activeTabText: {
        color: Colors.brand.gold,
    },
    matchesList: {
        paddingHorizontal: 24,
        gap: 20,
    },
    matchCardContainer: {
        backgroundColor: Colors.brand.purple,
        borderRadius: 28,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.15)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 10,
    },
    matchCard: {
        padding: 20,
    },
    matchBadgeArea: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    sportTag: {
        backgroundColor: 'rgba(255,215,0,0.1)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.2)',
    },
    sportTagText: {
        color: Colors.brand.gold,
        fontWeight: '900',
        fontSize: 10,
        letterSpacing: 2,
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    statusDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '900',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    matchMainInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    dateTimeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    dateBox: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.06)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    dateDay: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '900',
    },
    dateMonth: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 10,
        fontWeight: '900',
    },
    timeInfo: {
        gap: 2,
    },
    matchTime: {
        color: '#fff',
        fontSize: 20,
        fontWeight: '900',
    },
    matchLocation: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 13,
        fontWeight: '700',
        maxWidth: 180,
    },
    matchArrow: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    arrowText: {
        color: '#fff',
        fontSize: 18,
    },
    confirmedRow: {
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.06)',
        paddingTop: 16,
    },
    confirmedText: {
        color: Colors.brand.gold,
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    rsvpActions: {
        flexDirection: 'row',
        borderTopWidth: 1.5,
        borderTopColor: 'rgba(255,255,255,0.08)',
    },
    rsvpBtn: {
        flex: 1,
        paddingVertical: 18,
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.02)',
    },
    rsvpBtnActive: {
        backgroundColor: 'rgba(76,217,100,0.15)',
    },
    rsvpBtnInactive: {
        backgroundColor: 'rgba(239,68,68,0.25)', // Increased opacity
        borderTopWidth: 2,
        borderColor: '#EF4444' // Add border to emphasize selection
    },
    rsvpBtnText: {
        color: 'rgba(255,255,255,0.3)',
        fontSize: 13,
        fontWeight: '900',
        letterSpacing: 2,
    },
    rsvpBtnTextActive: {
        color: '#4CD964',
    },
    rsvpBtnTextInactive: {
        color: '#EF4444',
    },
    membersList: {
        paddingHorizontal: 24,
        gap: 12,
    },
    memberCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.03)',
        padding: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    memberAvatar: {
        width: 48,
        height: 48,
        borderRadius: 16,
        marginRight: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: '#111',
    },
    memberAvatarPlaceholder: {
        backgroundColor: 'rgba(255,215,0,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    memberAvatarText: {
        fontSize: 18,
        fontWeight: '900',
        color: Colors.brand.gold,
    },
    memberInfo: {
        flex: 1,
    },
    memberName: {
        color: '#fff',
        fontWeight: '900',
        fontSize: 16,
        marginBottom: 2,
    },
    memberRole: {
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        opacity: 0.7,
    },
    promoteBtn: {
        backgroundColor: 'rgba(255,215,0,0.1)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
    },
    promoteBtnText: {
        color: Colors.brand.gold,
        fontSize: 10,
        fontWeight: '900',
    },
    captainBadge: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: Colors.brand.gold,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 4,
        elevation: 4,
    },
    captainBadgeText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 14,
    },
    emptyContainer: {
        padding: 40,
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        borderStyle: 'dashed',
    },
    emptyText: {
        color: 'rgba(255,255,255,0.3)',
        fontSize: 14,
        fontWeight: '600',
    },
    footerActions: {
        marginTop: 40,
        paddingHorizontal: 24,
        gap: 12,
    },
    settingsBtn: {
        paddingVertical: 16,
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(255,255,255,0.02)',
    },
    settingsBtnText: {
        color: 'rgba(255,255,255,0.6)',
        fontWeight: '800',
        fontSize: 14,
    },
    leaveBtn: {
        paddingVertical: 16,
        alignItems: 'center',
    },
    leaveBtnText: {
        color: '#EF4444',
        fontWeight: '900',
        fontSize: 14,
        textTransform: 'uppercase',
        letterSpacing: 1,
        opacity: 0.8,
    }
});
