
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
    has_teams: boolean;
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
                    match_players(user_id, team)
                `)
                .eq('group_id', groupId)
                .eq('status', 'open')
                .order('scheduled_at', { ascending: true });

            if (matchesError) throw matchesError;

            const formattedMatches = matchesData.map((m: any) => ({
                id: m.id,
                sport: m.sport,
                scheduled_at: m.scheduled_at,
                location: m.location,
                status: m.status,
                confirmed_count: m.match_players?.length || 0,
                user_rsvp: user ? m.match_players?.some((p: any) => p.user_id === user.id) : false,
                has_teams: m.match_players?.some((p: any) => p.team !== null) || false
            }));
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
            if (willGo) {
                // Insert into match_players
                const { error } = await supabase
                    .from('match_players')
                    .insert({ match_id: matchId, user_id: currentUser });
                if (error && error.code !== '23505') throw error; // Ignore if already there
            } else {
                // Remove from match_players
                const { error } = await supabase
                    .from('match_players')
                    .delete()
                    .eq('match_id', matchId)
                    .eq('user_id', currentUser);
                if (error) throw error;
            }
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
                    <Pressable onPress={() => router.replace('/dashboard')} style={[styles.outlineButton, { marginTop: 20 }]}>
                        <Text style={[styles.outlineButtonText, { color: colors.text }]}>Voltar ao Início</Text>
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
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                        {/* ... hero section ... */}
                        <View style={styles.heroSection}>
                            <View style={styles.heroContent}>
                                <View style={[styles.teamIcon, { backgroundColor: '#fff', borderColor: Colors.brand.gold }]}>
                                    <Text style={styles.teamIconText}>{group.name.substring(0, 2).toUpperCase()}</Text>
                                </View>
                                <View>
                                    <Text style={[
                                        styles.heroTitle,
                                        {
                                            color: colors.text,
                                            fontSize: width < 380 ? 24 : 32
                                        }
                                    ]}>
                                        {group.name}
                                    </Text>
                                    <Text style={[styles.heroSubtitle, { color: colors.subText }]}>
                                        {members.length} / {group.max_players} Jogadores
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {/* ... invite code card ... */}
                        <View style={styles.card}>
                            <View style={styles.cardHeader}>
                                <Text style={styles.cardTitle}>CÓDIGO DE CONVITE</Text>
                            </View>
                            <Pressable onPress={copyCode}>
                                <Text style={[
                                    styles.highlightCode,
                                    { fontSize: width < 380 ? 32 : 40 }
                                ]}>
                                    {group.code}
                                </Text>
                            </Pressable>
                            <View style={styles.row}>
                                <Pressable style={styles.secondaryButton} onPress={copyCode}>
                                    <Text style={styles.secondaryButtonText}>COPIAR</Text>
                                </Pressable>
                                <Pressable style={styles.secondaryButton} onPress={shareCode}>
                                    <Text style={styles.secondaryButtonText}>COMPARTILHAR</Text>
                                </Pressable>
                            </View>
                        </View>

                        {isCaptain && (
                            <Pressable
                                style={styles.actionButton}
                                onPress={() => router.push({
                                    pathname: '/game/new',
                                    params: { groupId: group.id, groupName: group.name }
                                })}
                            >
                                <Text style={styles.actionButtonIcon}>📅</Text>
                                <View>
                                    <Text style={styles.actionButtonTitle}>MARCAR PARTIDA</Text>
                                    <Text style={styles.actionButtonSubtitle}>Agende o próximo jogo</Text>
                                </View>
                            </Pressable>
                        )}

                        <View style={styles.sectionHeader}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>PRÓXIMAS PARTIDAS</Text>
                            <View style={styles.matchCountBadge}>
                                <Text style={styles.matchCountText}>{matches.length}</Text>
                            </View>
                        </View>

                        {matches.length === 0 ? (
                            <View style={styles.emptyMatches}>
                                <Text style={styles.emptyMatchesText}>Nenhuma partida agendada.</Text>
                            </View>
                        ) : (
                            <View style={styles.matchList}>
                                {matches.map(match => (
                                    <View key={match.id} style={styles.matchCard}>
                                        <Pressable
                                            style={styles.matchInfo}
                                            onPress={() => router.push(`/game/${match.id}`)}
                                        >
                                            <View style={styles.sportBadge}>
                                                <Text style={styles.sportText}>{match.sport}</Text>
                                            </View>
                                            <Text style={styles.matchDate}>
                                                {new Date(match.scheduled_at).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
                                            </Text>
                                            <Text style={styles.matchTime}>
                                                🕒 {new Date(match.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                            </Text>
                                            <Text style={styles.matchLocation}>📍 {match.location}</Text>

                                            <View style={styles.confirmedDisplay}>
                                                <Text style={styles.confirmedText}>
                                                    ✅ {match.confirmed_count} JOGADORES CONFIRMADOS
                                                </Text>
                                            </View>

                                            {match.has_teams && (
                                                <View style={styles.viewTeamsBadge}>
                                                    <Text style={styles.viewTeamsText}>⚽ VISUALIZAR TIMES</Text>
                                                </View>
                                            )}
                                        </Pressable>

                                        <View style={styles.rsvpActions}>
                                            <Pressable
                                                style={[
                                                    styles.rsvpButton,
                                                    match.user_rsvp && styles.rsvpButtonActive,
                                                    rsvpLoading === match.id && { opacity: 0.5 }
                                                ]}
                                                onPress={() => handleRSVP(match.id, true)}
                                                disabled={rsvpLoading === match.id}
                                            >
                                                <Text style={[styles.rsvpButtonText, match.user_rsvp && styles.rsvpButtonTextActive]}>
                                                    {rsvpLoading === match.id && match.user_rsvp ? '...' : 'VOU'}
                                                </Text>
                                            </Pressable>
                                            <Pressable
                                                style={[
                                                    styles.rsvpButton,
                                                    !match.user_rsvp && styles.rsvpButtonInactive,
                                                    rsvpLoading === match.id && { opacity: 0.5 }
                                                ]}
                                                onPress={() => handleRSVP(match.id, false)}
                                                disabled={rsvpLoading === match.id}
                                            >
                                                <Text style={[styles.rsvpButtonText, !match.user_rsvp && styles.rsvpButtonTextInactive]}>
                                                    {rsvpLoading === match.id && !match.user_rsvp ? '...' : 'NÃO VOU'}
                                                </Text>
                                            </Pressable>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        )}

                        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 40 }]}>ELENCO DO TIME</Text>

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
                                        <View style={[styles.memberAvatar, { backgroundColor: '#eee' }]}>
                                            <Text style={styles.memberAvatarText}>{member.full_name.substring(0, 1)}</Text>
                                        </View>
                                    )}
                                    <View style={styles.memberInfo}>
                                        <Text style={styles.memberName}>{member.full_name}</Text>
                                        <Text style={styles.memberRole}>{member.role === 'owner' ? 'Criador' : member.role === 'captain' ? 'Capitão' : 'Jogador'}</Text>
                                    </View>
                                    {(isCaptain && member.role === 'member') && (
                                        <Pressable
                                            style={[styles.promoteButton, promotingId === member.user_id && { opacity: 0.7 }, { zIndex: 10 }]}
                                            onPress={() => {
                                                console.log('Button pressed for:', member.user_id);
                                                handlePromoteToCaptain(member.user_id);
                                            }}
                                            disabled={!!promotingId}
                                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        >
                                            {promotingId === member.user_id ? (
                                                <ActivityIndicator size="small" color={Colors.brand.gold} />
                                            ) : (
                                                <Text style={styles.promoteButtonText}>PROMOVER</Text>
                                            )}
                                        </Pressable>
                                    )}
                                    {(member.role === 'owner' || member.role === 'captain') && (
                                        <View style={styles.adminBadge}>
                                            <Text style={styles.adminBadgeText}>C</Text>
                                        </View>
                                    )}
                                </View>
                            ))}
                        </View>

                        <View style={styles.adminArea}>
                            {isCaptain && (
                                <Pressable
                                    style={styles.outlineButton}
                                    onPress={() => router.push(`/team/edit/${id}`)}
                                >
                                    <Text style={[styles.outlineButtonText, { color: colors.subText }]}>Configurações do Time</Text>
                                </Pressable>
                            )}

                            <Pressable
                                style={[styles.outlineButton, { marginTop: 12, borderColor: '#ff4444' }]}
                                onPress={handleLeaveTeam}
                            >
                                <Text style={[styles.outlineButtonText, { color: '#ff4444' }]}>Sair do Time</Text>
                            </Pressable>
                        </View>
                    </ScrollView>
                </ResponsiveContainer>
            </View >
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: Platform.OS === 'web' ? 40 : 20,
        paddingTop: 32,
        maxWidth: 1200,
        width: '100%',
        alignSelf: 'center',
    },
    heroSection: {
        marginBottom: 32,
    },
    heroContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    teamIcon: {
        width: 80,
        height: 80,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 20,
        borderWidth: 2,
    },
    teamIconText: {
        fontSize: 32,
        fontWeight: '900',
        color: Colors.brand.purple,
    },
    heroTitle: {
        fontSize: 32,
        fontWeight: '900',
        marginBottom: 4,
    },
    heroSubtitle: {
        fontSize: 16,
        fontWeight: '600',
    },
    card: {
        backgroundColor: Colors.brand.purple,
        borderRadius: 20,
        padding: 24,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    cardHeader: {
        marginBottom: 12,
    },
    cardTitle: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
    highlightCode: {
        fontSize: 40,
        fontWeight: '900',
        color: '#fff',
        letterSpacing: 4,
        marginBottom: 24,
        fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    row: {
        flexDirection: 'row',
        gap: 12,
    },
    secondaryButton: {
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.1)',
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    secondaryButtonText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 12,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.brand.gold,
        padding: 24,
        borderRadius: 20,
        marginBottom: 40,
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 8,
    },
    actionButtonIcon: {
        fontSize: 32,
        marginRight: 20,
    },
    actionButtonTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: '#000',
        marginBottom: 4,
    },
    actionButtonSubtitle: {
        fontSize: 14,
        color: '#333',
        fontWeight: '600',
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '900',
        marginBottom: 16,
        letterSpacing: 1,
    },
    membersList: {
        gap: 12,
    },
    memberCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#4b0082',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.3)',
    },
    memberAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    memberAvatarText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#000',
    },
    memberInfo: {
        flex: 1,
    },
    memberName: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 16,
        marginBottom: 2,
    },
    memberRole: {
        color: '#ccc',
        fontSize: 12,
    },
    adminBadge: {
        backgroundColor: Colors.brand.gold,
        width: 24,
        height: 24,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    adminBadgeText: {
        fontSize: 14,
        fontWeight: '900',
        color: '#000',
    },
    promoteButton: {
        backgroundColor: 'rgba(255, 215, 0, 0.15)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
        marginRight: 8,
    },
    promoteButtonText: {
        color: Colors.brand.gold,
        fontSize: 10,
        fontWeight: 'bold',
    },
    adminArea: {
        marginTop: 40,
        alignItems: 'center',
        marginBottom: 40,
    },
    outlineButton: {
        paddingVertical: 12,
        paddingHorizontal: 24,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#ccc',
        borderStyle: 'dashed',
    },
    outlineButtonText: {
        fontSize: 14,
        fontWeight: '600',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 16,
    },
    matchCountBadge: {
        backgroundColor: Colors.brand.gold,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    matchCountText: {
        color: '#000',
        fontSize: 12,
        fontWeight: '900',
    },
    emptyMatches: {
        padding: 32,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderStyle: 'dashed',
    },
    emptyMatchesText: {
        color: '#666',
        fontSize: 14,
    },
    matchList: {
        gap: 16,
    },
    matchCard: {
        backgroundColor: '#1a1a1a',
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    matchInfo: {
        padding: 20,
        gap: 8,
    },
    sportBadge: {
        alignSelf: 'flex-start',
        backgroundColor: 'rgba(255,215,0,0.1)',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.3)',
    },
    sportText: {
        color: Colors.brand.gold,
        fontSize: 10,
        fontWeight: '900',
        textTransform: 'uppercase',
    },
    matchDate: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '900',
        textTransform: 'capitalize',
    },
    matchTime: {
        color: '#ccc',
        fontSize: 14,
        fontWeight: '600',
    },
    matchLocation: {
        color: '#ccc',
        fontSize: 14,
        fontWeight: '600',
    },
    confirmedDisplay: {
        marginTop: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.05)',
    },
    confirmedText: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: 'bold',
    },
    rsvpActions: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.1)',
    },
    rsvpButton: {
        flex: 1,
        paddingVertical: 16,
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.02)',
    },
    rsvpButtonActive: {
        backgroundColor: 'rgba(0,255,0,0.1)',
    },
    rsvpButtonInactive: {
        backgroundColor: 'rgba(255,0,0,0.05)',
    },
    rsvpButtonText: {
        color: '#666',
        fontSize: 13,
        fontWeight: '900',
        letterSpacing: 1,
    },
    rsvpButtonTextActive: {
        color: '#4ade80',
    },
    rsvpButtonTextInactive: {
        color: '#f87171',
    },
    viewTeamsBadge: {
        marginTop: 12,
        backgroundColor: Colors.brand.gold,
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 12,
        alignSelf: 'flex-start',
    },
    viewTeamsText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 12,
        letterSpacing: 0.5,
    },
});
